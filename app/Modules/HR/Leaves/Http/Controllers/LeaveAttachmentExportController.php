<?php

namespace App\Modules\HR\Leaves\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveAttachment;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Services\LeaveQueryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LeaveAttachmentExportController extends Controller
{
    public function __construct(private readonly LeaveQueryService $queryService) {}

    public function export(Request $request): StreamedResponse
    {
        $actor = $request->user();
        $viewScope = PermissionScope::permission($actor, 'view_leave');
        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');
        $managedUserIds = PermissionScope::managedUserIds($actor);

        $filtersBag = [
            'view' => (string) $request->query('view', 'list'),
            'search' => trim((string) $request->query('search', '')),
            'status' => (string) $request->query('status', 'all'),
            'leave_type_id' => (string) $request->query('leave_type_id', 'all'),
            'employee_id' => (string) $request->query('employee_id', 'all'),
            'start_date' => trim((string) $request->query('start_date', '')),
            'end_date' => trim((string) $request->query('end_date', '')),
            'reporting_team' => in_array((string) $request->query('reporting_team', '0'), ['1', 'true', 'yes'], true),
        ];

        $ids = $this->queryService->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
            ->orderByDesc('leaves.leave_date')
            ->pluck('leaves.id')
            ->all();

        $leaves = Leave::with(['user:id,name', 'user.employee.department:id,name', 'leaveType:id,name,paid', 'approver:id,name'])
            ->whereIn('id', $ids)
            ->orderByDesc('leave_date')
            ->get();

        return response()->streamDownload(function () use ($leaves) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Employee', 'Department', 'Leave Type', 'Paid', 'Date', 'Duration', 'Half Day Slot', 'Status', 'Pre-Approved', 'Approver', 'Reason']);
            foreach ($leaves as $l) {
                fputcsv($out, [
                    $l->id,
                    $l->user?->name,
                    $l->user?->employee?->department?->name,
                    $l->leaveType?->name,
                    ($l->leaveType?->paid ?? $l->paid) ? 'Yes' : 'No',
                    $l->leave_date?->format('Y-m-d'),
                    $l->duration,
                    $l->half_day_type ?? '',
                    $l->status,
                    $l->manager_status_permission === 'pre-approve' ? 'Yes' : 'No',
                    $l->approver?->name,
                    $l->reason,
                ]);
            }
            fclose($out);
        }, 'leaves-export-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    public function downloadAttachment(LeaveAttachment $attachment): StreamedResponse
    {
        if (!$attachment->hashname || !Storage::disk('public')->exists($attachment->hashname)) {
            abort(404, 'Attachment file not found.');
        }

        return Storage::disk('public')->download($attachment->hashname, $attachment->filename);
    }

    public function destroyAttachment(Request $request, Leave $leave, LeaveAttachment $attachment): RedirectResponse
    {
        if ((int) $attachment->leave_id !== (int) $leave->id) {
            abort(404);
        }

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = PermissionScope::permission($actor, 'edit_leave');
        if (!$isSuper && !PermissionScope::matchesRecord($editScope, $actor?->id, $leave->user_id, $leave->added_by)) {
            abort(403);
        }

        if ($attachment->hashname && Storage::disk('public')->exists($attachment->hashname)) {
            Storage::disk('public')->delete($attachment->hashname);
        }
        $attachment->delete();

        return back()->with('success', 'Attachment removed.');
    }
}
