<?php

namespace App\Modules\HR\Attendance\Services;

use App\Models\User;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class AttendanceSummaryService
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    /**
     * Build monthly summary matrix, hourly matrix, optional by-member view, and today overview.
     *
     * @param  Collection<int, Employee>  $employees
     * @param  array<int, int>  $managedUserIds
     * @return array<string, mixed>
     */
    public function buildMonthlyAndTodayPayload(
        Collection $employees,
        int $year,
        int $month,
        string $view,
        ?int $employeeId,
        string $flag,
        string $attScope,
        ?User $actor,
        array $managedUserIds,
        ?AttendanceSetting $setting
    ): array {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $todayStr = $nowLocal->format('Y-m-d');
        $todayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $todayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $startOfMonthLocal = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->startOfDay();
        $endOfMonthLocal = $startOfMonthLocal->copy()->endOfMonth()->endOfDay();
        $startOfMonthUtc = $startOfMonthLocal->copy()->setTimezone('UTC');
        $endOfMonthUtc = $endOfMonthLocal->copy()->setTimezone('UTC');
        $daysInMonth = $startOfMonthLocal->daysInMonth;

        $openDays = $this->policy->resolveOpenDays($setting);
        $lateRatio = ($setting && (int) $setting->late_mark_count_deduction > 0) ? (int) $setting->late_mark_count_deduction : 3;
        $halfDayRatio = ($setting && (int) $setting->half_day_count_deduction > 0) ? (int) $setting->half_day_count_deduction : 2;

        $userIds = $employees->pluck('user_id')->filter()->map(fn ($v) => (int) $v)->values()->all();
        $managedLookup = array_flip($managedUserIds);

        $dayHeaders = [];
        for ($d = 1; $d <= $daysInMonth; $d++) {
            $dc = Carbon::create($year, $month, $d, 0, 0, 0, $tz);
            $dayHeaders[] = [
                'day' => $d,
                'date' => $dc->format('Y-m-d'),
                'weekday' => $dc->format('D'),
                'is_today' => $dc->format('Y-m-d') === $todayStr,
                'is_weekend' => !$this->policy->isOpenDay($dc, $openDays),
            ];
        }

        $holidays = Holiday::query()
            ->whereBetween('date', [$startOfMonthLocal->toDateString(), $endOfMonthLocal->toDateString()])
            ->get()
            ->keyBy(fn ($h) => Carbon::parse($h->date)->format('Y-m-d'));

        $leavesByUserDate = [];
        $schedulesByUserDate = [];
        $attendancesByUserDate = [];

        if (!empty($userIds)) {
            $leaves = Leave::query()
                ->with('leaveType:id,name,color')
                ->whereIn('user_id', $userIds)
                ->where('status', 'approved')
                ->whereBetween('leave_date', [$startOfMonthLocal->toDateString(), $endOfMonthLocal->toDateString()])
                ->get();

            foreach ($leaves as $leave) {
                $d = Carbon::parse($leave->leave_date)->format('Y-m-d');
                $isHalfLeave = $leave->duration === 'half day';
                $typeName = $leave->leaveType?->name ?? 'Leave';
                $slotLabel = $isHalfLeave
                    ? ($leave->half_day_type === 'second_half' ? ' (2nd Half)' : ' (1st Half)')
                    : '';
                $leavesByUserDate[(int) $leave->user_id][$d] = [
                    'type' => $isHalfLeave ? 'half_leave' : 'leave',
                    'leave_type' => $typeName,
                    'leave_color' => $leave->leaveType?->color ?? '#2563eb',
                    'half_day_type' => $leave->half_day_type,
                    'reason' => trim($typeName . $slotLabel . ($leave->reason ? ': ' . $leave->reason : '')),
                ];
            }

            $schedules = ShiftSchedule::query()
                ->with('shift')
                ->whereIn('user_id', $userIds)
                ->whereBetween('date', [$startOfMonthLocal->toDateString(), $endOfMonthLocal->toDateString()])
                ->get();
            foreach ($schedules as $sch) {
                $schedulesByUserDate[(int) $sch->user_id][Carbon::parse($sch->date)->format('Y-m-d')] = $sch;
            }

            $monthAttQuery = Attendance::query()
                ->with('shift:id,name,short_code,color,office_start_time,office_end_time')
                ->whereIn('user_id', $userIds)
                ->whereBetween('clock_in_time', [$startOfMonthUtc, $endOfMonthUtc])
                ->orderBy('clock_in_time');

            if ($attScope === 'added' && $actor) {
                $monthAttQuery->where(function ($q) use ($actor, $managedUserIds) {
                    $q->where('added_by', $actor->id)->orWhere('user_id', $actor->id);
                    if (!empty($managedUserIds)) {
                        $q->orWhereIn('user_id', $managedUserIds);
                    }
                });
            }

            foreach ($monthAttQuery->get() as $att) {
                $localDate = $att->clock_in_time->copy()->setTimezone($tz)->format('Y-m-d');
                $attendancesByUserDate[(int) $att->user_id][$localDate][] = $att;
            }
        }

        $summaryRows = [];
        $hourRows = [];
        $monthPresentPunches = 0;
        $monthLatePunches = 0;
        $monthHalfDayPunches = 0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $joiningDateStr = $emp->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;
            $exitDateStr = $emp->last_date ? Carbon::parse($emp->last_date)->format('Y-m-d') : null;
            $isSelf = $actor && $uid === (int) $actor->id;
            $isDirectReport = isset($managedLookup[$uid]);

            $days = [];
            $hourDays = [];
            $onTimeCount = 0;
            $presentCount = 0;
            $lateCount = 0;
            $halfDayCount = 0;
            $absentCount = 0;
            $leaveCount = 0;
            $holidayCount = 0;
            $dayOffCount = 0;
            $activeDaysInPeriod = 0;
            $totalMinutes = 0;

            for ($day = 1; $day <= $daysInMonth; $day++) {
                $dayCarbon = Carbon::create($year, $month, $day, 0, 0, 0, $tz);
                $dateStr = $dayCarbon->format('Y-m-d');
                $atts = $attendancesByUserDate[$uid][$dateStr] ?? [];
                $leaveInfo = $leavesByUserDate[$uid][$dateStr] ?? null;

                if (($joiningDateStr && $dateStr < $joiningDateStr) || ($exitDateStr && $dateStr > $exitDateStr)) {
                    $days[$day] = ['status' => 'before_joining'];
                    $hourDays[$day] = ['hours' => '-', 'minutes' => 0, 'status' => 'before_joining'];
                    continue;
                }

                $activeDaysInPeriod++;

                if (!empty($atts)) {
                    /** @var Attendance $first */
                    $first = $atts[0];
                    /** @var Attendance $last */
                    $last = $atts[count($atts) - 1];
                    $isLate = collect($atts)->contains(fn ($a) => (bool) $a->late);
                    $isHalf = collect($atts)->contains(fn ($a) => (bool) $a->half_day) || ($leaveInfo && $leaveInfo['type'] === 'half_leave');
                    $status = $isHalf ? 'half_day' : ($isLate ? 'late' : 'present');

                    $presentCount++;
                    $monthPresentPunches++;
                    if ($isHalf) {
                        $halfDayCount++;
                        $monthHalfDayPunches++;
                    } elseif ($isLate) {
                        $lateCount++;
                        $monthLatePunches++;
                    } else {
                        $onTimeCount++;
                    }

                    $dayMinutes = $this->policy->calculateEntriesMinutes($atts, $setting, $tz, $todayStr);
                    $totalMinutes += $dayMinutes;

                    $firstInLocal = $first->clock_in_time?->copy()->setTimezone($tz);
                    $lastOutLocal = $last->clock_out_time?->copy()->setTimezone($tz);
                    $isBiometric = $this->policy->isBiometricRecord($first);

                    $days[$day] = [
                        'status' => $status,
                        'attendance_id' => $first->id,
                        'count' => count($atts),
                        'clock_in' => $firstInLocal?->format('h:i A'),
                        'clock_out' => $lastOutLocal?->format('h:i A'),
                        'working_from' => $first->working_from ?: ($first->work_from_type ?: 'office'),
                        'source' => $first->source ?: ($isBiometric ? 'biometric' : 'manual_admin'),
                        'is_biometric' => $isBiometric,
                        'late' => $isLate,
                        'half_day' => $isHalf,
                        'shift_id' => $first->shift_id,
                        'shift_name' => $first->shift?->name,
                        'occasion' => $leaveInfo ? $leaveInfo['reason'] : null,
                    ];

                    $hourDays[$day] = [
                        'hours' => $dayMinutes > 0 ? sprintf('%d:%02d', intdiv($dayMinutes, 60), $dayMinutes % 60) : '0:00',
                        'minutes' => $dayMinutes,
                        'status' => $status,
                        'attendance_id' => $first->id,
                    ];
                } elseif ($leaveInfo) {
                    $leaveCount++;
                    $days[$day] = [
                        'status' => $leaveInfo['type'] === 'half_leave' ? 'half_day' : 'leave',
                        'occasion' => $leaveInfo['reason'],
                        'leave_type' => $leaveInfo['leave_type'],
                    ];
                    $hourDays[$day] = ['hours' => 'L', 'minutes' => 0, 'status' => 'leave'];
                } elseif (isset($holidays[$dateStr])) {
                    $holidayCount++;
                    $days[$day] = [
                        'status' => 'holiday',
                        'occasion' => $holidays[$dateStr]->occasion ?? 'Holiday',
                    ];
                    $hourDays[$day] = ['hours' => 'H', 'minutes' => 0, 'status' => 'holiday'];
                } elseif ($this->policy->isDayOff($dayCarbon, $schedulesByUserDate[$uid][$dateStr] ?? null, $openDays)) {
                    $dayOffCount++;
                    $days[$day] = ['status' => 'day_off', 'occasion' => 'Weekly Rest / Day Off'];
                    $hourDays[$day] = ['hours' => 'OFF', 'minutes' => 0, 'status' => 'day_off'];
                } elseif ($dateStr > $todayStr) {
                    $days[$day] = ['status' => 'future'];
                    $hourDays[$day] = ['hours' => '-', 'minutes' => 0, 'status' => 'future'];
                } else {
                    $absentCount++;
                    $days[$day] = ['status' => 'absent'];
                    $hourDays[$day] = ['hours' => 'A', 'minutes' => 0, 'status' => 'absent'];
                }
            }

            $lateDeduction = $lateRatio > 0 ? (int) floor($lateCount / $lateRatio) : 0;
            $halfDayDeduction = $halfDayRatio > 0 ? (int) floor($halfDayCount / $halfDayRatio) : 0;
            $restCredits = $holidayCount + $dayOffCount;
            $payableBase = $activeDaysInPeriod > 0 ? $activeDaysInPeriod : $daysInMonth;
            $netPayable = max(
                0,
                min(
                    $payableBase,
                    $onTimeCount + $lateCount + $halfDayCount + $restCredits + $leaveCount - $lateDeduction - $halfDayDeduction
                )
            );

            if ($flag === 'late' && $lateCount === 0) {
                continue;
            }
            if ($flag === 'half_day' && $halfDayCount === 0) {
                continue;
            }

            $summaryRows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? ('Employee #' . $emp->id),
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'is_self' => $isSelf,
                'is_direct_report' => $isDirectReport,
                'department' => $emp->department?->name ?? '-',
                'designation' => $emp->designation?->name ?? '-',
                'days' => $days,
                'totals' => [
                    'on_time' => $onTimeCount,
                    'present' => $presentCount,
                    'late' => $lateCount,
                    'half_day' => $halfDayCount,
                    'leave' => $leaveCount,
                    'holiday' => $holidayCount,
                    'day_off' => $dayOffCount,
                    'absent' => $absentCount,
                    'late_deduction' => $lateDeduction,
                    'half_day_deduction' => $halfDayDeduction,
                    'total_deductions' => $lateDeduction + $halfDayDeduction,
                    'payable_days' => $netPayable,
                    'total_days' => $payableBase,
                ],
            ];

            $hourRows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? ('Employee #' . $emp->id),
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'department' => $emp->department?->name ?? '-',
                'designation' => $emp->designation?->name ?? '-',
                'days' => $hourDays,
                'total_minutes' => $totalMinutes,
                'total_hours_formatted' => sprintf('%dh %02dm', intdiv($totalMinutes, 60), $totalMinutes % 60),
            ];
        }

        $byMemberData = null;
        if ($view === 'by_member') {
            $selectedUserId = $employeeId ?: ($employees->first()?->user_id);
            $selectedEmp = $employees->firstWhere('user_id', $selectedUserId) ?? $employees->first();
            if ($selectedEmp) {
                $uid = (int) $selectedEmp->user_id;
                $memberRow = collect($summaryRows)->firstWhere('user_id', $uid);
                $memberEntries = [];
                $memberTotalMins = 0;

                for ($day = 1; $day <= $daysInMonth; $day++) {
                    $dayCarbon = Carbon::create($year, $month, $day, 0, 0, 0, $tz);
                    $dateStr = $dayCarbon->format('Y-m-d');
                    $cell = $memberRow['days'][$day] ?? ['status' => 'future'];
                    $atts = $attendancesByUserDate[$uid][$dateStr] ?? [];
                    $dayMinutes = !empty($atts) ? $this->policy->calculateEntriesMinutes($atts, $setting, $tz, $todayStr) : 0;
                    $memberTotalMins += $dayMinutes;

                    $memberEntries[] = [
                        'day' => $day,
                        'date' => $dateStr,
                        'date_formatted' => $dayCarbon->format('D, d M Y'),
                        'status' => $cell['status'],
                        'occasion' => $cell['occasion'] ?? null,
                        'clock_in' => $cell['clock_in'] ?? '-',
                        'clock_out' => $cell['clock_out'] ?? '-',
                        'working_from' => $cell['working_from'] ?? '-',
                        'source' => $cell['source'] ?? '-',
                        'is_biometric' => (bool) ($cell['is_biometric'] ?? false),
                        'hours' => $dayMinutes > 0 ? sprintf('%02dh %02dm', intdiv($dayMinutes, 60), $dayMinutes % 60) : '-',
                        'attendance_id' => $cell['attendance_id'] ?? null,
                    ];
                }

                $byMemberData = [
                    'user_id' => $uid,
                    'employee_id' => $selectedEmp->id,
                    'employee_code' => $selectedEmp->employee_code ?: ('EMP-' . $uid),
                    'name' => $selectedEmp->user?->name ?? 'Employee',
                    'image_url' => $selectedEmp->user?->image_url,
                    'initials' => $selectedEmp->user?->initials ?? 'U',
                    'department' => $selectedEmp->department?->name ?? '-',
                    'designation' => $selectedEmp->designation?->name ?? '-',
                    'total_hours_formatted' => sprintf('%dh %02dm', intdiv($memberTotalMins, 60), $memberTotalMins % 60),
                    'totals' => $memberRow['totals'] ?? [
                        'on_time' => 0, 'present' => 0, 'late' => 0, 'half_day' => 0,
                        'leave' => 0, 'holiday' => 0, 'day_off' => 0, 'absent' => 0,
                        'late_deduction' => 0, 'half_day_deduction' => 0, 'total_deductions' => 0,
                        'payable_days' => 0, 'total_days' => $daysInMonth,
                    ],
                    'entries' => $memberEntries,
                ];
            }
        }

        // Today Overview + Self Clock state
        $todayAttendances = Attendance::query()
            ->with('shift:id,name,color')
            ->whereBetween('clock_in_time', [$todayStartUtc, $todayEndUtc])
            ->orderBy('clock_in_time')
            ->get()
            ->groupBy('user_id');

        $todayLeaves = Leave::query()
            ->with('leaveType:id,name')
            ->where('status', 'approved')
            ->whereDate('leave_date', $todayStr)
            ->get()
            ->keyBy('user_id');

        $todayHoliday = Holiday::whereDate('date', $todayStr)->first();
        $isTodayRestDay = !$this->policy->isOpenDay($nowLocal, $openDays);

        $todayOverview = [];
        $todayPresent = 0;
        $todayLate = 0;
        $todayHalfDay = 0;
        $todayOnLeave = 0;
        $todayAbsent = 0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $atts = $todayAttendances->get($uid);
            $empLeave = $todayLeaves->get($uid);
            $baseRow = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? 'Employee',
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'department' => $emp->department?->name ?? '-',
                'designation' => $emp->designation?->name ?? '-',
                'clock_in' => '-',
                'clock_out' => '-',
                'working_from' => '-',
                'source' => '-',
                'is_biometric' => false,
            ];

            if ($atts && $atts->isNotEmpty()) {
                /** @var Attendance $first */
                $first = $atts->first();
                /** @var Attendance $last */
                $last = $atts->last();
                $isLate = $atts->contains(fn ($a) => (bool) $a->late);
                $isHalf = $atts->contains(fn ($a) => (bool) $a->half_day);
                $todayPresent++;
                if ($isLate) {
                    $todayLate++;
                }
                if ($isHalf) {
                    $todayHalfDay++;
                }
                $isBio = $this->policy->isBiometricRecord($first);
                $todayOverview[] = array_merge($baseRow, [
                    'status' => $isHalf ? 'Half Day' : ($isLate ? 'Late' : 'Present'),
                    'clock_in' => $first->clock_in_time?->copy()->setTimezone($tz)->format('h:i A') ?? '-',
                    'clock_out' => $last->clock_out_time?->copy()->setTimezone($tz)->format('h:i A') ?? '-',
                    'working_from' => $first->working_from ?: ($first->work_from_type ?: 'office'),
                    'source' => $first->source ?: ($isBio ? 'biometric' : 'manual_admin'),
                    'is_biometric' => $isBio,
                ]);
            } elseif ($empLeave) {
                $todayOnLeave++;
                $todayOverview[] = array_merge($baseRow, [
                    'status' => 'On Leave (' . ($empLeave->leaveType?->name ?? 'Leave') . ')',
                ]);
            } elseif ($todayHoliday) {
                $todayOverview[] = array_merge($baseRow, [
                    'status' => 'Holiday (' . $todayHoliday->occasion . ')',
                ]);
            } elseif ($isTodayRestDay) {
                $todayOverview[] = array_merge($baseRow, ['status' => 'Weekly Off']);
            } else {
                $todayAbsent++;
                $todayOverview[] = array_merge($baseRow, ['status' => 'Absent']);
            }
        }

        $selfClockState = null;
        if ($actor && $setting && $setting->employee_clock_in_out && $setting->show_clock_in_button) {
            $myTodayAtts = $todayAttendances->get($actor->id) ?? collect();
            $openPunch = $myTodayAtts->first(fn (Attendance $a) => $a->clock_out_time === null);
            $maxPerDay = (int) ($setting->clockin_in_day ?: 1);
            $selfClockState = [
                'enabled' => true,
                'active_attendance_id' => $openPunch?->id,
                'clocked_in_at' => $openPunch?->clock_in_time?->copy()->setTimezone($tz)->format('h:i A'),
                'today_count' => $myTodayAtts->count(),
                'max_per_day' => $maxPerDay,
                'can_clock_in' => !$openPunch && $myTodayAtts->count() < $maxPerDay,
                'can_clock_out' => (bool) $openPunch,
            ];
        }

        $policyNotice = null;
        if ($setting) {
            $activeShift = $setting->defaultShift;
            $startLabel = $activeShift?->office_start_time ?? $setting->office_start_time;
            $endLabel = $activeShift?->office_end_time ?? $setting->office_end_time;
            $shiftLabel = $activeShift
                ? "{$activeShift->name} ({$this->policy->formatTime12($startLabel)} – {$this->policy->formatTime12($endLabel)})"
                : "{$this->policy->formatTime12($startLabel)} – {$this->policy->formatTime12($endLabel)}";

            $policyNotice = [
                'shift_label' => $shiftLabel,
                'timezone' => $tz,
                'late_mark_duration' => (int) ($activeShift?->late_mark_duration ?? $setting->late_mark_duration ?? 20),
                'halfday_mark_time' => ($activeShift?->halfday_mark_time ?? $setting->halfday_mark_time)
                    ? $this->policy->formatTime12($activeShift?->halfday_mark_time ?? $setting->halfday_mark_time)
                    : null,
                'late_mark_count_deduction' => $lateRatio,
                'half_day_count_deduction' => $halfDayRatio,
                'clockin_in_day' => (int) ($activeShift?->clockin_in_day ?? $setting->clockin_in_day ?? 1),
            ];
        }

        return [
            'daysInMonth' => $daysInMonth,
            'dayHeaders' => $dayHeaders,
            'summaryRows' => $summaryRows,
            'hourRows' => $hourRows,
            'byMemberData' => $byMemberData,
            'todayOverview' => $todayOverview,
            'todayDateFormatted' => $nowLocal->format('l, d M Y'),
            'todayStats' => [
                'total_employees' => count($employees),
                'present' => $todayPresent,
                'late' => $todayLate,
                'half_day' => $todayHalfDay,
                'on_leave' => $todayOnLeave,
                'absent' => $todayAbsent,
            ],
            'selfClock' => $selfClockState,
            'policyNotice' => $policyNotice,
            'monthPunches' => [
                'present' => $monthPresentPunches,
                'late' => $monthLatePunches,
                'half_day' => $monthHalfDayPunches,
            ],
            'startOfMonthUtc' => $startOfMonthUtc,
            'endOfMonthUtc' => $endOfMonthUtc,
            'todayStr' => $todayStr,
        ];
    }
}
