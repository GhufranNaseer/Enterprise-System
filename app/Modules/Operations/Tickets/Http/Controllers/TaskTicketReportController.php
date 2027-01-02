<?php

namespace App\Modules\Operations\Tickets\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Operations\Tickets\Models\Ticket;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TaskTicketReportController extends Controller
{
    public function index(Request $request): Response
    {
        $dateFrom = (string) $request->input('date_from', now()->startOfMonth()->toDateString());
        $dateTo = (string) $request->input('date_to', now()->toDateString());

        $base = Ticket::query()
            ->whereDate('created_at', '>=', $dateFrom)
            ->whereDate('created_at', '<=', $dateTo);

        $summary = [
            'total' => (clone $base)->count(),
            'open' => (clone $base)->where('status', 'open')->count(),
            'pending' => (clone $base)->where('status', 'pending')->count(),
            'resolved' => (clone $base)->where('status', 'resolved')->count(),
            'closed' => (clone $base)->where('status', 'closed')->count(),
        ];

        $byAgent = Ticket::query()
            ->selectRaw('agent_id, COUNT(*) as total, SUM(status = "resolved") as resolved, SUM(status = "closed") as closed, SUM(status = "open") as open')
            ->whereDate('created_at', '>=', $dateFrom)
            ->whereDate('created_at', '<=', $dateTo)
            ->groupBy('agent_id')
            ->with('agent:id,name')
            ->get();

        return Inertia::render('Operations/Tickets/Reports', [
            'summary' => $summary,
            'byAgent' => $byAgent,
            'filters' => compact('dateFrom', 'dateTo'),
        ]);
    }
}
