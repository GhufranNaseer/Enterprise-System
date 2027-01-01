<?php

namespace App\Modules\HR\Reports\Services;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use Carbon\Carbon;

class LeaveReportService
{
    public function __construct(
        private readonly AttendancePolicyService $policy,
        private readonly LeaveBalanceService $balances
    ) {}

    /**
     * @return array{rows: array<int, array<string, mixed>>, totals: array<string, int|float>}
     */
    public function generate(
        ?User $actor,
        string $startDate,
        string $endDate,
        ?int $employeeId,
        ?int $departmentId,
        string $search,
        string $context = 'grid'
    ): array {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $todayStr = Carbon::now($tz)->format('Y-m-d');
        $startStr = Carbon::parse($startDate, $tz)->format('Y-m-d');
        $endStr = Carbon::parse($endDate, $tz)->format('Y-m-d');
        if ($endStr < $startStr) {
            $endStr = $startStr;
        }

        $isSuper = PermissionScope::isSuperAdmin($actor);
        $reportScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_leave_report');
        $managedUserIds = PermissionScope::managedUserIds($actor);

        $empQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'department:id,name', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));

        $this->policy->applyEmployeeVisibilityScope($empQuery, $reportScope, $actor, $managedUserIds);

        if ($employeeId) {
            $empQuery->where('user_id', $employeeId);
        }
        if ($departmentId) {
            $empQuery->where('department_id', $departmentId);
        }
        if ($search !== '') {
            $empQuery->where(fn ($q) => $q->where('employee_code', 'like', "%{$search}%")
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")));
        }

        $employees = $empQuery->orderBy('id')->get();
        $userIds = $employees->pluck('user_id')->filter()->map(fn ($id) => (int) $id)->values()->all();

        $leavesByUser = collect();
        $upcomingByUser = collect();

        if (!empty($userIds)) {
            $flagCol = $context === 'csv' ? 'show_in_report_csv' : 'show_in_report_grid';
            $leavesByUser = Leave::with('leaveType:id,name,color,paid')
                ->whereIn('user_id', $userIds)
                ->whereBetween('leave_date', [$startStr, $endStr])
                ->whereHas('leaveType', fn ($lt) => $lt->where($flagCol, true))
                ->get()
                ->groupBy('user_id');

            $upcomingByUser = Leave::whereIn('user_id', $userIds)
                ->where('leave_date', '>', $todayStr)
                ->where('status', '!=', 'rejected')
                ->whereHas('leaveType', fn ($lt) => $lt->where($flagCol, true))
                ->get()
                ->groupBy('user_id');
        }

        $rows = [];
        $sumApproved = 0.0;
        $sumPending = 0.0;
        $sumUpcoming = 0.0;
        $sumPaid = 0.0;
        $sumUnpaid = 0.0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $uLeaves = $leavesByUser->get($uid) ?? collect();
            $uUpcoming = $upcomingByUser->get($uid) ?? collect();

            $approved = 0.0;
            $pending = 0.0;
            $rejected = 0.0;
            $paidDays = 0.0;
            $unpaidDays = 0.0;

            foreach ($uLeaves as $l) {
                $weight = $l->duration === 'half day' ? 0.5 : 1.0;
                if ($l->status === 'approved') {
                    $approved += $weight;
                    if ($l->paid) {
                        $paidDays += $weight;
                    } else {
                        $unpaidDays += $weight;
                    }
                } elseif ($l->status === 'pending') {
                    $pending += $weight;
                } elseif ($l->status === 'rejected') {
                    $rejected += $weight;
                }
            }

            $upcoming = 0.0;
            foreach ($uUpcoming as $ul) {
                $upcoming += $ul->duration === 'half day' ? 0.5 : 1.0;
            }

            $quotas = $this->balances->forUser($uid, $endStr, null, true);
            $allocatedTotal = 0.0;
            $remainingTotal = 0.0;
            foreach ($quotas as $q) {
                if (!empty($q['is_eligible'])) {
                    $allocatedTotal += (float) ($q['allocated'] ?? 0);
                    $remainingTotal += (float) ($q['remaining'] ?? 0);
                }
            }

            $sumApproved += $approved;
            $sumPending += $pending;
            $sumUpcoming += $upcoming;
            $sumPaid += $paidDays;
            $sumUnpaid += $unpaidDays;

            $rows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? 'Employee',
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'department' => $emp->department?->name ?? '—',
                'designation' => $emp->designation?->name ?? '—',
                'approved_days' => round($approved, 1),
                'pending_days' => round($pending, 1),
                'rejected_days' => round($rejected, 1),
                'upcoming_days' => round($upcoming, 1),
                'paid_days' => round($paidDays, 1),
                'unpaid_days' => round($unpaidDays, 1),
                'quota_allocated' => round($allocatedTotal, 1),
                'quota_remaining' => round($remainingTotal, 1),
            ];
        }

        return [
            'rows' => $rows,
            'totals' => [
                'employees' => count($rows),
                'approved_days' => round($sumApproved, 1),
                'pending_days' => round($sumPending, 1),
                'upcoming_days' => round($sumUpcoming, 1),
                'paid_days' => round($sumPaid, 1),
                'unpaid_days' => round($sumUnpaid, 1),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function employeeBreakdown(User $targetUser, string $startDate, string $endDate): array
    {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $todayStr = Carbon::now($tz)->format('Y-m-d');
        $startStr = Carbon::parse($startDate, $tz)->format('Y-m-d');
        $endStr = Carbon::parse($endDate, $tz)->format('Y-m-d');

        $periodLeaves = Leave::with(['leaveType:id,name,color', 'approver:id,name'])
            ->where('user_id', $targetUser->id)
            ->whereBetween('leave_date', [$startStr, $endStr])
            ->orderByDesc('leave_date')
            ->get();

        $upcomingLeaves = Leave::with('leaveType:id,name,color')
            ->where('user_id', $targetUser->id)
            ->where('leave_date', '>', $todayStr)
            ->where('status', '!=', 'rejected')
            ->orderBy('leave_date')
            ->get();

        $formatRows = static fn ($items) => $items->map(fn (Leave $l) => [
            'id' => $l->id,
            'date' => $l->leave_date?->format('d M Y') ?? '—',
            'leave_type' => $l->leaveType?->name ?? 'Leave',
            'color' => $l->leaveType?->color ?? '#2563eb',
            'duration' => $l->duration === 'half day' ? '0.5 Day (Half)' : '1.0 Day',
            'paid' => (bool) $l->paid,
            'status' => $l->status,
            'reason' => $l->reason ?? '—',
            'approver' => $l->approver?->name ?? '—',
        ])->values()->all();

        $quotas = array_map(function (array $q) {
            unset($q['_internal_allocated'], $q['_internal_used'], $q['_internal_remaining']);
            return $q;
        }, $this->balances->forUser($targetUser->id, $endStr, null, true));

        return [
            'user_id' => $targetUser->id,
            'name' => $targetUser->name,
            'quotas' => $quotas,
            'approved' => $formatRows($periodLeaves->where('status', 'approved')),
            'pending' => $formatRows($periodLeaves->where('status', 'pending')),
            'upcoming' => $formatRows($upcomingLeaves),
        ];
    }
}
