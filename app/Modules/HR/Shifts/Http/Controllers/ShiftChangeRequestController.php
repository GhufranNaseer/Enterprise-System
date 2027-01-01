<?php

namespace App\Modules\HR\Shifts\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\EmployeeShiftChangeRequest;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShiftChangeRequestController extends Controller
{
    public function __construct(private readonly SystemNotificationService $notifications) {}
    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canManage = $isSuper || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $setting = AttendanceSetting::first();

        if (!$canManage && $setting && !$setting->allow_shift_change) {
            abort(403, 'Employee shift change requests are disabled in Attendance Settings.');
        }

        $validated = $request->validate([
            'date' => ['required', 'date'],
            'requested_shift_id' => ['required', 'integer', 'exists:shifts,id'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $requestedShift = Shift::findOrFail($validated['requested_shift_id']);
        if (str_contains(strtolower($requestedShift->name), 'day off')) {
            return back()->withErrors(['requested_shift_id' => 'Cannot request Day Off as a shift change.']);
        }

        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $schedule = ShiftSchedule::where('user_id', $actor->id)->whereDate('date', $dateStr)->first();
        $currentShiftId = $schedule?->shift_id ?? $setting?->default_shift_id;

        if ($currentShiftId && (int) $currentShiftId === (int) $requestedShift->id) {
            return back()->withErrors(['requested_shift_id' => 'You are already assigned to this shift on that date.']);
        }

        $req = EmployeeShiftChangeRequest::updateOrCreate(
            [
                'user_id' => $actor->id,
                'date' => $dateStr,
                'status' => 'waiting',
            ],
            [
                'shift_schedule_id' => $schedule?->id,
                'current_shift_id' => $currentShiftId,
                'requested_shift_id' => $requestedShift->id,
                'reason' => $validated['reason'] ?? null,
            ]
        );

        $managerId = Employee::where('user_id', $actor->id)->value('reporting_manager_id');
        $recipients = $managerId ? User::where('id', $managerId)->get() : collect();
        $this->notifications->notifyUsers(
            $recipients,
            'shift-change-request',
            'Shift Change Request',
            "{$actor->name} requested {$requestedShift->name} on {$dateStr}.",
            '/shifts?tab=change_requests'
        );

        return back()->with('success', 'Shift change request submitted.');
    }

    public function approve(Request $request, EmployeeShiftChangeRequest $changeRequest): RedirectResponse
    {
        $this->authorizeReview($request, $changeRequest);

        if ($changeRequest->status !== 'waiting') {
            return back()->withErrors(['status' => 'Only pending shift change requests can be approved.']);
        }

        $actor = $request->user();

        DB::transaction(function () use ($changeRequest, $actor) {
            $schedule = ShiftSchedule::updateOrCreate(
                ['user_id' => $changeRequest->user_id, 'date' => $changeRequest->date->format('Y-m-d')],
                [
                    'shift_id' => $changeRequest->requested_shift_id,
                    'added_by' => $actor?->id,
                    'remarks' => 'Approved shift change request #' . $changeRequest->id,
                ]
            );

            $changeRequest->update([
                'shift_schedule_id' => $schedule->id,
                'status' => 'accepted',
                'reviewed_by' => $actor?->id,
                'reviewed_at' => now(),
            ]);
        });

        $requester = User::find($changeRequest->user_id);
        if ($requester) {
            $this->notifications->notifyUsers(
                [$requester],
                'shift-change-request',
                'Shift Change Approved',
                "Your shift change request for {$changeRequest->date->format('d M Y')} was approved.",
                '/shifts?tab=change_requests'
            );
        }

        return back()->with('success', 'Shift change request approved and roster updated.');
    }

    public function reject(Request $request, EmployeeShiftChangeRequest $changeRequest): RedirectResponse
    {
        $this->authorizeReview($request, $changeRequest);

        if ($changeRequest->status !== 'waiting') {
            return back()->withErrors(['status' => 'Only pending shift change requests can be rejected.']);
        }

        $changeRequest->update([
            'status' => 'rejected',
            'reviewed_by' => $request->user()?->id,
            'reviewed_at' => now(),
        ]);

        $requester = User::find($changeRequest->user_id);
        if ($requester) {
            $this->notifications->notifyUsers(
                [$requester],
                'shift-change-request',
                'Shift Change Rejected',
                "Your shift change request for {$changeRequest->date->format('d M Y')} was rejected.",
                '/shifts?tab=change_requests'
            );
        }

        return back()->with('success', 'Shift change request rejected.');
    }

    public function destroy(Request $request, EmployeeShiftChangeRequest $changeRequest): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canManage = $isSuper || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $isOwnerPending = (int) $changeRequest->user_id === (int) $actor?->id && $changeRequest->status === 'waiting';

        if (!$canManage && !$isOwnerPending) {
            abort(403, 'You do not have permission to delete this shift change request.');
        }

        $changeRequest->delete();

        return back()->with('success', 'Shift change request removed.');
    }

    private function authorizeReview(Request $request, EmployeeShiftChangeRequest $changeRequest): void
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canManage = $isSuper || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $isDirectManager = $actor && Employee::where('user_id', $changeRequest->user_id)
            ->where('reporting_manager_id', $actor->id)
            ->exists();

        if (!$canManage && !$isDirectManager) {
            abort(403, 'You do not have permission to review this shift change request.');
        }
    }
}
