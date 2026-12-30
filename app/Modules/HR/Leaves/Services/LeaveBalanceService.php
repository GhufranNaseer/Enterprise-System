<?php

namespace App\Modules\HR\Leaves\Services;

use App\Models\User;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use Carbon\Carbon;

class LeaveBalanceService
{
    public function __construct(
        private readonly LeaveEligibilityService $eligibility,
    ) {}

    /**
     * Compute all eligible leave balances for a user in a single grouped query.
     * Strictly preserves `show_counter_on_create` so hidden quotas are never leaked to UI cards.
     *
     * @return array<int, array<string, mixed>>
     */
    public function forUser(int $userId, ?string $referenceDate = null, ?int $excludeLeaveId = null): array
    {
        $user = User::with(['employee', 'roles'])->find($userId);
        if (!$user) {
            return [];
        }

        $ref = $referenceDate ? Carbon::parse($referenceDate) : now();
        $cycleStart = Carbon::create($ref->year, 1, 1)->startOfDay();
        $cycleEnd = Carbon::create($ref->year, 12, 31)->endOfDay();
        $roleIds = $user->roles->pluck('id')->all();

        $leaveTypes = LeaveType::orderBy('id')->get();
        $quotas = EmployeeLeaveQuota::where('user_id', $userId)->pluck('allocated_days', 'leave_type_id');

        $usageRows = Leave::where('user_id', $userId)
            ->whereIn('status', ['approved', 'pending'])
            ->whereBetween('leave_date', [$cycleStart->toDateString(), $cycleEnd->toDateString()])
            ->when($excludeLeaveId, fn ($q) => $q->where('id', '!=', $excludeLeaveId))
            ->selectRaw('leave_type_id, COUNT(*) as total_rows, SUM(CASE WHEN duration = "half day" THEN 1 ELSE 0 END) as half_days')
            ->groupBy('leave_type_id')
            ->get()
            ->keyBy('leave_type_id');

        $result = [];
        foreach ($leaveTypes as $lt) {
            if (!$this->eligibility->isEligible($lt, $user, $roleIds, $ref)) {
                continue;
            }

            $allocated = (float) ($quotas[$lt->id] ?? $lt->annual_quota);
            $usage = $usageRows->get($lt->id);
            $used = (float) (($usage->total_rows ?? 0) - (($usage->half_days ?? 0) * 0.5));
            $remaining = max(0.0, $allocated - $used);

            $result[] = [
                'leave_type_id' => $lt->id,
                'name' => $lt->name,
                'color' => $lt->color ?: '#2563eb',
                'paid' => (bool) $lt->paid,
                'monthly_limit' => (int) $lt->monthly_limit,
                'show_counter_on_create' => (bool) $lt->show_counter_on_create,
                // Omit counts from UI exposure when hidden flag is set
                'allocated' => $lt->show_counter_on_create ? $allocated : null,
                'used' => $lt->show_counter_on_create ? $used : null,
                'remaining' => $lt->show_counter_on_create ? $remaining : null,
                '_internal_allocated' => $allocated,
                '_internal_used' => $used,
                '_internal_remaining' => $remaining,
            ];
        }

        return $result;
    }

    /**
     * Exact balance check used internally by LeaveWorkflowService.
     *
     * @return array{allocated: float, used: float, remaining: float}
     */
    public function balanceForType(int $userId, int $leaveTypeId, string $referenceDate, ?int $excludeLeaveId = null): array
    {
        $all = $this->forUser($userId, $referenceDate, $excludeLeaveId);
        foreach ($all as $item) {
            if ($item['leave_type_id'] === $leaveTypeId) {
                return [
                    'allocated' => (float) $item['_internal_allocated'],
                    'used' => (float) $item['_internal_used'],
                    'remaining' => (float) $item['_internal_remaining'],
                ];
            }
        }

        $lt = LeaveType::findOrFail($leaveTypeId);
        $quota = EmployeeLeaveQuota::where('user_id', $userId)->where('leave_type_id', $leaveTypeId)->first();
        $allocated = (float) ($quota ? $quota->allocated_days : $lt->annual_quota);

        return ['allocated' => $allocated, 'used' => 0.0, 'remaining' => $allocated];
    }
}
