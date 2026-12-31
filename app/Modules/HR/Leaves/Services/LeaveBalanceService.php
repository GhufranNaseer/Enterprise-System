<?php

namespace App\Modules\HR\Leaves\Services;

use App\Models\User;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use Carbon\Carbon;

class LeaveBalanceService
{
    public function __construct(
        private readonly LeaveEligibilityService $eligibility,
    ) {}

    /**
     * Compute leave balances for a user in a single grouped query.
     *
     * When `$includeAdminDetails` is false (default for Apply Leave & regular employee views),
     * ineligible leave types are omitted and `show_counter_on_create = false` masks counts to null.
     * When `$includeAdminDetails` is true (HR/Admin managing an employee's individual leave quotas),
     * all leave types are returned with real `allocated`, `used`, `remaining`, `default_quota`,
     * `is_custom`, and `is_eligible` flags so HR/Admin can adjust any quota directly.
     *
     * @return array<int, array<string, mixed>>
     */
    public function forUser(
        int $userId,
        ?string $referenceDate = null,
        ?int $excludeLeaveId = null,
        bool $includeAdminDetails = false,
    ): array {
        $user = User::with(['employee', 'roles'])->find($userId);
        if (!$user) {
            return [];
        }

        $ref = $referenceDate ? Carbon::parse($referenceDate) : now();
        [$cycleStart, $cycleEnd] = $this->resolveCycleBounds($user, $ref);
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
            $isEligible = $this->eligibility->isEligible($lt, $user, $roleIds, $ref);
            if (!$isEligible && !$includeAdminDetails) {
                continue;
            }

            $defaultQuota = (float) $lt->annual_quota;
            $allocated = $quotas->has($lt->id) ? (float) $quotas[$lt->id] : $defaultQuota;
            $usage = $usageRows->get($lt->id);
            $used = (float) (($usage->total_rows ?? 0) - (($usage->half_days ?? 0) * 0.5));
            $remaining = max(0.0, $allocated - $used);
            $exposeCounts = $includeAdminDetails || (bool) $lt->show_counter_on_create;

            $result[] = [
                'leave_type_id' => $lt->id,
                'name' => $lt->name,
                'badge_code' => $lt->badge_code,
                'color' => $lt->color ?: '#2563eb',
                'paid' => (bool) $lt->paid,
                'monthly_limit' => (int) $lt->monthly_limit,
                'show_counter_on_create' => (bool) $lt->show_counter_on_create,
                'default_quota' => $includeAdminDetails ? $defaultQuota : ($lt->show_counter_on_create ? $defaultQuota : null),
                'is_custom' => abs($allocated - $defaultQuota) > 0.001,
                'is_eligible' => $isEligible,
                'allocated' => $exposeCounts ? $allocated : null,
                'used' => $exposeCounts ? $used : null,
                'remaining' => $exposeCounts ? $remaining : null,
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
        $all = $this->forUser($userId, $referenceDate, $excludeLeaveId, true);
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

    /**
     * Resolve leave cycle start & end dates matching Pms-badarexpo (`joining_date` vs `year_start`).
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    private function resolveCycleBounds(User $user, Carbon $ref): array
    {
        $setting = LeaveSetting::first();
        $mode = $setting?->leaves_start_from ?? 'year_start';
        $yearStartMonth = max(1, min(12, (int) ($setting?->year_starts_from ?? 1)));

        if ($mode === 'joining_date' && $user->employee?->joining_date) {
            $joining = $user->employee->joining_date;
            $daysInMonth = Carbon::create($ref->year, $joining->month, 1)->daysInMonth;
            $cycleStart = Carbon::create($ref->year, $joining->month, min($joining->day, $daysInMonth))->startOfDay();
            if ($cycleStart->gt($ref)) {
                $cycleStart->subYear();
            }

            return [$cycleStart, $cycleStart->copy()->addYear()->subDay()->endOfDay()];
        }

        $cycleStart = Carbon::create($ref->year, $yearStartMonth, 1)->startOfDay();
        if ($cycleStart->gt($ref)) {
            $cycleStart->subYear();
        }

        return [$cycleStart, $cycleStart->copy()->addYear()->subDay()->endOfDay()];
    }
}
