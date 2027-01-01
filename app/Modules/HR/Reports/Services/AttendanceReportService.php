<?php

namespace App\Modules\HR\Reports\Services;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Carbon\CarbonPeriod;

class AttendanceReportService
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    /**
     * @return array{rows: array<int, array<string, mixed>>, totals: array<string, int|float>, period_days: int}
     */
    public function generate(
        ?User $actor,
        string $startDate,
        string $endDate,
        ?int $employeeId,
        ?int $departmentId,
        ?int $designationId,
        string $search
    ): array {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $todayStr = Carbon::now($tz)->format('Y-m-d');

        $startLocal = Carbon::parse($startDate, $tz)->startOfDay();
        $endLocal = Carbon::parse($endDate, $tz)->endOfDay();
        if ($endLocal->lt($startLocal)) {
            $endLocal = $startLocal->copy()->endOfDay();
        }
        if ($startLocal->diffInDays($endLocal) > 366) {
            $endLocal = $startLocal->copy()->addDays(366)->endOfDay();
        }

        $startUtc = $startLocal->copy()->setTimezone('UTC');
        $endUtc = $endLocal->copy()->setTimezone('UTC');
        $periodDays = (int) $startLocal->copy()->startOfDay()->diffInDays($endLocal->copy()->startOfDay()) + 1;

        $setting = AttendanceSetting::with('defaultShift')->first();
        $openDays = $this->policy->resolveOpenDays($setting);
        $lateRatio = ($setting && (int) $setting->late_mark_count_deduction > 0) ? (int) $setting->late_mark_count_deduction : 3;
        $halfDayRatio = ($setting && (int) $setting->half_day_count_deduction > 0) ? (int) $setting->half_day_count_deduction : 2;

        $isSuper = PermissionScope::isSuperAdmin($actor);
        $reportScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance_report');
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
        if ($designationId) {
            $empQuery->where('designation_id', $designationId);
        }
        if ($search !== '') {
            $empQuery->where(fn ($q) => $q->where('employee_code', 'like', "%{$search}%")
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")));
        }

        $employees = $empQuery->orderBy('id')->get();
        $userIds = $employees->pluck('user_id')->filter()->map(fn ($id) => (int) $id)->values()->all();

        $holidays = Holiday::whereBetween('date', [$startLocal->toDateString(), $endLocal->toDateString()])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->flip()
            ->all();

        $leavesByUserDate = [];
        $schedulesByUserDate = [];
        $attByUserDate = [];

        if (!empty($userIds)) {
            $leaves = Leave::whereIn('user_id', $userIds)
                ->where('status', 'approved')
                ->whereBetween('leave_date', [$startLocal->toDateString(), $endLocal->toDateString()])
                ->get(['user_id', 'leave_date', 'duration']);

            foreach ($leaves as $l) {
                $d = $l->leave_date?->format('Y-m-d') ?? '';
                $leavesByUserDate[(int) $l->user_id][$d] = $l->duration === 'half day' ? 0.5 : 1.0;
            }

            $schedules = ShiftSchedule::with('shift')
                ->whereIn('user_id', $userIds)
                ->whereBetween('date', [$startLocal->toDateString(), $endLocal->toDateString()])
                ->get();

            foreach ($schedules as $s) {
                $schedulesByUserDate[(int) $s->user_id][$s->date?->format('Y-m-d') ?? ''] = $s;
            }

            $atts = Attendance::whereIn('user_id', $userIds)
                ->whereBetween('clock_in_time', [$startUtc, $endUtc])
                ->orderBy('clock_in_time')
                ->get();

            foreach ($atts as $att) {
                $d = $att->clock_in_time->copy()->setTimezone($tz)->format('Y-m-d');
                $attByUserDate[(int) $att->user_id][$d][] = $att;
            }
        }

        $period = CarbonPeriod::create($startLocal->toDateString(), $endLocal->toDateString());
        $rows = [];
        $sumPresent = 0;
        $sumLate = 0;
        $sumHalf = 0;
        $sumLeaves = 0.0;
        $sumAbsent = 0;
        $sumMinutes = 0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $joinStr = $emp->joining_date?->format('Y-m-d');
            $exitStr = $emp->last_date?->format('Y-m-d');

            $activeDays = 0;
            $workingDays = 0;
            $present = 0;
            $onTime = 0;
            $late = 0;
            $halfDay = 0;
            $leavesDays = 0.0;
            $holidaysAndOff = 0;
            $absent = 0;
            $minutes = 0;

            foreach ($period as $dayCarbon) {
                $dateStr = $dayCarbon->format('Y-m-d');
                if (($joinStr && $dateStr < $joinStr) || ($exitStr && $dateStr > $exitStr)) {
                    continue;
                }

                $activeDays++;
                $atts = $attByUserDate[$uid][$dateStr] ?? [];
                $leaveVal = $leavesByUserDate[$uid][$dateStr] ?? 0.0;
                $isHoliday = isset($holidays[$dateStr]);
                $isOff = !$isHoliday && $this->policy->isDayOff($dayCarbon, $schedulesByUserDate[$uid][$dateStr] ?? null, $openDays);

                if (!$isHoliday && !$isOff) {
                    $workingDays++;
                }

                if (!empty($atts)) {
                    $isLate = collect($atts)->contains(fn ($a) => (bool) $a->late);
                    $isHalf = collect($atts)->contains(fn ($a) => (bool) $a->half_day) || $leaveVal === 0.5;
                    $present++;
                    if ($isHalf) {
                        $halfDay++;
                        if ($leaveVal === 0.5) {
                            $leavesDays += 0.5;
                        }
                    } elseif ($isLate) {
                        $late++;
                    } else {
                        $onTime++;
                    }
                    $minutes += $this->policy->calculateEntriesMinutes($atts, $setting, $tz, $todayStr);
                } elseif ($leaveVal > 0) {
                    $leavesDays += $leaveVal;
                    if ($leaveVal === 0.5 && $dateStr <= $todayStr && !$isHoliday && !$isOff) {
                        $halfDay++;
                    }
                } elseif ($isHoliday || $isOff) {
                    $holidaysAndOff++;
                } elseif ($dateStr <= $todayStr) {
                    $absent++;
                }
            }

            $lateDeduction = $lateRatio > 0 ? (int) floor($late / $lateRatio) : 0;
            $halfDeduction = $halfDayRatio > 0 ? (int) floor($halfDay / $halfDayRatio) : 0;
            $totalDeductions = $lateDeduction + $halfDeduction;
            $netPayable = max(
                0,
                min(
                    $activeDays,
                    round($onTime + $late + $halfDay + $holidaysAndOff + $leavesDays - $totalDeductions, 1)
                )
            );

            $sumPresent += $present;
            $sumLate += $late;
            $sumHalf += $halfDay;
            $sumLeaves += $leavesDays;
            $sumAbsent += $absent;
            $sumMinutes += $minutes;

            $rows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? 'Employee',
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'department' => $emp->department?->name ?? '—',
                'designation' => $emp->designation?->name ?? '—',
                'working_days' => $workingDays,
                'present' => $present,
                'on_time' => $onTime,
                'late' => $late,
                'half_day' => $halfDay,
                'leaves' => round($leavesDays, 1),
                'holidays_and_off' => $holidaysAndOff,
                'absent' => $absent,
                'total_minutes' => $minutes,
                'total_hours' => sprintf('%dh %02dm', intdiv($minutes, 60), $minutes % 60),
                'deductions' => $totalDeductions,
                'net_payable_days' => $netPayable,
                'active_days' => $activeDays,
            ];
        }

        return [
            'rows' => $rows,
            'period_days' => $periodDays,
            'totals' => [
                'employees' => count($rows),
                'present' => $sumPresent,
                'late' => $sumLate,
                'half_day' => $sumHalf,
                'leaves' => round($sumLeaves, 1),
                'absent' => $sumAbsent,
                'total_hours' => sprintf('%dh %02dm', intdiv($sumMinutes, 60), $sumMinutes % 60),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function employeeBreakdown(User $targetUser, string $startDate, string $endDate): array
    {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $startLocal = Carbon::parse($startDate, $tz)->startOfDay();
        $endLocal = Carbon::parse($endDate, $tz)->endOfDay();
        if ($endLocal->lt($startLocal)) {
            $endLocal = $startLocal->copy()->endOfDay();
        }

        $atts = Attendance::with('shift:id,name')
            ->where('user_id', $targetUser->id)
            ->whereBetween('clock_in_time', [$startLocal->copy()->setTimezone('UTC'), $endLocal->copy()->setTimezone('UTC')])
            ->orderBy('clock_in_time')
            ->get();

        $entries = $atts->map(function (Attendance $a) use ($tz) {
            $inLocal = $a->clock_in_time?->copy()->setTimezone($tz);
            $outLocal = $a->clock_out_time?->copy()->setTimezone($tz);
            $mins = ($inLocal && $outLocal) ? max(0, (int) $inLocal->diffInMinutes($outLocal)) : 0;

            return [
                'id' => $a->id,
                'date' => $inLocal?->format('D, d M Y') ?? '—',
                'shift' => $a->shift?->name ?? 'Default',
                'clock_in' => $inLocal?->format('h:i A') ?? '—',
                'clock_out' => $outLocal?->format('h:i A') ?? '—',
                'hours' => $mins > 0 ? sprintf('%dh %02dm', intdiv($mins, 60), $mins % 60) : '—',
                'status' => $a->half_day ? 'Half Day' : ($a->late ? 'Late' : 'On Time'),
                'working_from' => $a->working_from ?: 'office',
            ];
        })->values()->all();

        return [
            'user_id' => $targetUser->id,
            'name' => $targetUser->name,
            'entries' => $entries,
        ];
    }
}
