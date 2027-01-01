<?php

namespace App\Modules\HR\Leaves\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Services\LeaveQueryService;
use App\Modules\HR\Leaves\Services\LeaveWorkflowService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class LeaveDecisionController extends Controller
{
    public function __construct(
        private readonly LeaveQueryService $queryService,
        private readonly LeaveWorkflowService $workflow,
        private readonly SystemNotificationService $notifications,
    ) {}

    public function preApprove(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->queryService->assertCanManagerOrGlobalAct($actor, $leave, 'pre-approve');

        $scope = (string) $request->input('scope', 'group');
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            Leave::where('group_token', $leave->group_token)
                ->where('status', 'pending')
                ->update(['manager_status_permission' => 'pre-approve']);
        } else {
            $leave->update(['manager_status_permission' => 'pre-approve']);
        }

        if ($owner = User::find($leave->user_id)) {
            $this->notifications->notifyUsers(
                [$owner],
                'leave-status-updated',
                'Leave Pre-Approved',
                "Your leave request for {$leave->leave_date?->format('d M Y')} was pre-approved by {$actor?->name}.",
                '/leaves'
            );
        }

        return back()->with('success', 'Leave request pre-approved by reporting manager.');
    }

    public function approve(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->queryService->assertCanManagerOrGlobalAct($actor, $leave, 'approve');

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'scope' => ['nullable', 'in:single,group'],
        ]);

        $scope = $validated['scope'] ?? 'group';
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::where('group_token', $leave->group_token)->where('status', 'pending')->get();
            foreach ($batch as $item) {
                $this->workflow->approve($item, $actor?->id, $validated['reason'] ?? null);
            }
        } else {
            $this->workflow->approve($leave, $actor?->id, $validated['reason'] ?? null);
        }

        if ($owner = User::find($leave->user_id)) {
            $this->notifications->notifyUsers(
                [$owner],
                'leave-status-updated',
                'Leave Approved',
                "Your leave request for {$leave->leave_date?->format('d M Y')} has been approved.",
                '/leaves'
            );
        }

        return back()->with('success', 'Leave request approved.');
    }

    public function reject(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->queryService->assertCanManagerOrGlobalAct($actor, $leave, 'reject');

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'scope' => ['nullable', 'in:single,group'],
        ]);

        $scope = $validated['scope'] ?? 'group';
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::where('group_token', $leave->group_token)->where('status', 'pending')->get();
            foreach ($batch as $item) {
                $this->workflow->reject($item, $actor?->id, $validated['reason'] ?? null);
            }
        } else {
            $this->workflow->reject($leave, $actor?->id, $validated['reason'] ?? null);
        }

        if ($owner = User::find($leave->user_id)) {
            $this->notifications->notifyUsers(
                [$owner],
                'leave-status-updated',
                'Leave Rejected',
                "Your leave request for {$leave->leave_date?->format('d M Y')} was rejected.",
                '/leaves'
            );
        }

        return back()->with('success', 'Leave request rejected.');
    }

    public function bulkAction(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:leaves,id'],
            'action' => ['required', 'in:approve,reject,pending,delete'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);

        if (in_array($validated['action'], ['approve', 'reject', 'pending'], true)
            && !$isSuper
            && PermissionScope::permission($actor, 'approve_or_reject_leaves') !== 'all'
        ) {
            abort(403, 'You do not have permission to bulk update leave statuses.');
        }

        if ($validated['action'] === 'delete'
            && !$isSuper
            && PermissionScope::permission($actor, 'delete_leave') !== 'all'
        ) {
            abort(403, 'You do not have permission to bulk delete leaves.');
        }

        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $selected = Leave::whereIn('id', $validated['ids'])->get();

        $tokens = $selected->where('duration', 'multiple')->pluck('group_token')->filter()->unique()->values()->all();
        $targets = !empty($tokens)
            ? Leave::with('attachments')->where(function ($q) use ($validated, $tokens) {
                $q->whereIn('id', $validated['ids'])->orWhereIn('group_token', $tokens);
            })->get()
            : Leave::with('attachments')->whereIn('id', $validated['ids'])->get();

        $count = 0;
        foreach ($targets as $leave) {
            if ($validated['action'] === 'approve') {
                $this->workflow->approve($leave, $actor?->id, $validated['reason'] ?? null);
                $count++;
            } elseif ($validated['action'] === 'reject') {
                $this->workflow->reject($leave, $actor?->id, $validated['reason'] ?? 'Bulk rejected');
                $count++;
            } elseif ($validated['action'] === 'pending') {
                $leave->update(['status' => 'pending', 'approved_by' => null, 'approved_at' => null]);
                $count++;
            } elseif ($validated['action'] === 'delete') {
                if ($leave->status !== 'pending' && !$canDeleteApproved) {
                    continue;
                }
                $this->queryService->purgeAttachments($leave);
                $leave->delete();
                $count++;
            }
        }

        return back()->with('success', "Bulk action applied to {$count} leave record(s).");
    }
}
