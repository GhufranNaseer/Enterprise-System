<?php

namespace App\Modules\Operations\GatePass\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Operations\GatePass\Models\GatePassRequest;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GatePassReportController extends Controller
{
    public function index(Request $request): Response
    {
        $dateFrom = (string) $request->input('date_from', now()->startOfMonth()->toDateString());
        $dateTo = (string) $request->input('date_to', now()->toDateString());
        $status = (string) $request->input('status', 'all');

        $query = GatePassRequest::query()
            ->with(['requester:id,name', 'department:id,team_name'])
            ->withCount('items')
            ->whereDate('request_date', '>=', $dateFrom)
            ->whereDate('request_date', '<=', $dateTo)
            ->when($status !== 'all' && $status !== '', fn ($q) => $q->where('status', $status))
            ->orderByDesc('request_date');

        $records = $query->paginate(25)->withQueryString();

        return Inertia::render('Operations/GatePass/Reports', [
            'records' => $records,
            'filters' => compact('dateFrom', 'dateTo', 'status'),
        ]);
    }

    public function export(Request $request)
    {
        $rows = GatePassRequest::with(['requester:id,name', 'department:id,team_name'])
            ->orderByDesc('id')
            ->limit(2000)
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Request #', 'Date', 'Requester', 'Department', 'Type', 'Return Type', 'Status', 'Purpose']);
            foreach ($rows as $r) {
                fputcsv($out, [
                    $r->request_number, $r->request_date, $r->requester?->name ?? '-',
                    $r->department?->team_name ?? '-', $r->type, $r->return_type, $r->status, $r->purpose,
                ]);
            }
            fclose($out);
        }, 'gate-pass-report-' . now()->format('Y-m-d') . '.csv');
    }
}
