<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceAuditLog;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    public const COMPANY_TIMEZONE = 'Asia/Karachi';

    public function index(Request $request): Response
    {
        $view = (string) $request->query('view', 'summary');
        $allowedViews = ['summary', 'by_member', 'by_hour', 'list', 'by_map_location', 'today', 'audit_logs'];
        if (!in_array($view, $allowedViews, true)) {
            $view = 'summary';
        }

        $tz = self::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $month = (int) $request->query('month', $nowLocal->month);
        $year = (int) $request->query('year', $nowLocal->year);
        if ($month < 1 || $month > 12) {
            $month = $nowLocal->month;
        }
        if ($year < 2000 || $year > 2100) {
            $year = $nowLocal->year;
        }

        $search = trim((string) $request->query('search', ''));
        $departmentId = $request->query('department_id') && is_numeric($request->query('department_id'))
            ? (int) $request->query('department_id')
            : null;
        $designationId = $request->query('designation_id') && is_numeric($request->query('designation_id'))
            ? (int) $request->query('designation_id')
            : null;
        $employeeId = $request->query('employee_id') && is_numeric($request->query('employee_id'))
            ? (int) $request->query('employee_id')
            : null;

        $flag = (string) $request->query('flag', 'all'); // all | late | half_day
        if (!in_array($flag, ['all', 'late', 'half_day'], true)) {
            $flag = 'all';
        }

        $sourceFilter = (string) $request->query('source', 'all');
        if (!in_array($sourceFilter, ['all', 'biometric', 'manual_admin', 'employee_self', 'import', 'bulk'], true)) {
            $sourceFilter = 'all';
        }

        $actionFilter = (string) $request->query('action_type', 'all');
        if (!in_array($actionFilter, ['all', 'created', 'updated', 'deleted', 'bulk_marked', 'imported'], true)) {
            $actionFilter = 'all';
        }

        $reportingTeam = in_array((string) $request->query('reporting_team', '0'), ['1', 'true', 'yes'], true);
        $date = trim((string) $request->query('date', ''));
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        // Local month boundaries converted to UTC for querying UTC-stored clock_in_time
        $startOfMonthLocal = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->startOfDay();
        $endOfMonthLocal = $startOfMonthLocal->copy()->endOfMonth()->endOfDay();
        $startOfMonthUtc = $startOfMonthLocal->copy()->setTimezone('UTC');
        $endOfMonthUtc = $endOfMonthLocal->copy()->setTimezone('UTC');

        $daysInMonth = $startOfMonthLocal->daysInMonth;
        $todayStr = $nowLocal->format('Y-m-d');
        $todayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $todayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $setting = AttendanceSetting::with('defaultShift')->first();
        $openDays = $this->resolveOpenDays($setting);
        $lateRatio = ($setting && (int) $setting->late_mark_count_deduction > 0) ? (int) $setting->late_mark_count_deduction : 3;
        $halfDayRatio = ($setting && (int) $setting->half_day_count_deduction > 0) ? (int) $setting->half_day_count_deduction : 2;

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $attScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance');
        $addScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'add_attendance');
        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_attendance');
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_attendance');
        $canViewLogs = $isSuper || PermissionScope::permission($actor, 'view_attendance_logs') === 'all';
        $canManageSettings = $isSuper || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';

        if ($view === 'audit_logs' && !$canViewLogs) {
            $view = 'summary';
        }

        // Direct reports managed by the current actor (exact Badarexpo reporting_to parity!)
        $managedUserIds = $actor
            ? Employee::where('reporting_manager_id', $actor->id)->pluck('user_id')->map(fn ($id) => (int) $id)->all()
            : [];
        $managedLookup = array_flip($managedUserIds);
        $reportingTeamCount = !empty($managedUserIds)
            ? User::whereIn('id', $managedUserIds)->where('status', 'active')->count()
            : 0;

        // 1. Active employees visible under current RBAC scope + Reporting Manager inclusion
        $employeesQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'department:id,name', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));

        $this->applyEmployeeVisibilityScope($employeesQuery, $attScope, $actor, $managedUserIds);

        if ($reportingTeam && $actor) {
            $employeesQuery->where('reporting_manager_id', $actor->id);
        }
        if ($search !== '') {
            $employeesQuery->where(function ($q) use ($search) {
                $q->where('employee_code', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }
        if ($departmentId) {
            $employeesQuery->where('department_id', $departmentId);
        }
        if ($designationId) {
            $employeesQuery->where('designation_id', $designationId);
        }
        if ($employeeId) {
            $employeesQuery->where('user_id', $employeeId);
        }

        $employees = $employeesQuery->orderBy('id')->get();
        $userIds = $employees->pluck('user_id')->filter()->map(fn ($v) => (int) $v)->values()->all();

        // Day headers with weekday labels (e.g. Mon, Tue, ..., Sun)
        $dayHeaders = [];
        for ($d = 1; $d <= $daysInMonth; $d++) {
            $dc = Carbon::create($year, $month, $d, 0, 0, 0, $tz);
            $dayHeaders[] = [
                'day' => $d,
                'date' => $dc->format('Y-m-d'),
                'weekday' => $dc->format('D'),
                'is_today' => $dc->format('Y-m-d') === $todayStr,
                'is_weekend' => !$this->isOpenDay($dc, $openDays),
            ];
        }

        // 2. Holidays in selected month
        $holidays = Holiday::query()
            ->whereBetween('date', [$startOfMonthLocal->toDateString(), $endOfMonthLocal->toDateString()])
            ->get()
            ->keyBy(fn ($h) => Carbon::parse($h->date)->format('Y-m-d'));

        // 3. Approved leaves in selected month (including Leave Type name, color, and Half-Day slot!)
        $leavesByUserDate = [];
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
        }

        // 4. Shift schedules in month (roster overrides & explicit Day Offs)
        $schedulesByUserDate = [];
        if (!empty($userIds)) {
            $schedules = ShiftSchedule::query()
                ->with('shift')
                ->whereIn('user_id', $userIds)
                ->whereBetween('date', [$startOfMonthLocal->toDateString(), $endOfMonthLocal->toDateString()])
                ->get();
            foreach ($schedules as $sch) {
                $d = Carbon::parse($sch->date)->format('Y-m-d');
                $schedulesByUserDate[(int) $sch->user_id][$d] = $sch;
            }
        }

        // 5. Attendances in selected month (grouped by Asia/Karachi local date!)
        $attendancesByUserDate = [];
        if (!empty($userIds)) {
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

        // 6. Build Monthly Summary Grid & Hour Grid (with Badarexpo Payable Days & Deductions formula)
        $summaryRows = [];
        $hourRows = [];
        $monthPresentPunches = 0;
        $monthLatePunches = 0;
        $monthHalfDayPunches = 0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $joiningDateStr = $emp->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;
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

                if ($joiningDateStr && $dateStr < $joiningDateStr) {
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

                    $dayMinutes = $this->calculateEntriesMinutes($atts, $setting, $tz, $todayStr);
                    $totalMinutes += $dayMinutes;

                    $firstInLocal = $first->clock_in_time?->copy()->setTimezone($tz);
                    $lastOutLocal = $last->clock_out_time?->copy()->setTimezone($tz);
                    $isBiometric = $this->isBiometricRecord($first);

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
                } elseif ($this->isDayOff($dayCarbon, $schedulesByUserDate[$uid][$dateStr] ?? null, $openDays)) {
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

            // Exact Badarexpo Payable Days & Late/Half-Day Deduction formula (summary_data.blade.php lines 91-95)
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

            // Optional flag filter on Summary/Hour rows when user filters by Late Only / Half Day Only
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

        // 7. By Member Detail View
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
                    $dayMinutes = !empty($atts) ? $this->calculateEntriesMinutes($atts, $setting, $tz, $todayStr) : 0;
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

        // 8. Paginated List View (with per-row RBAC can_edit / can_delete & biometric badge)
        $recordsQuery = Attendance::query()
            ->with([
                'user:id,name,email,image',
                'user.employee:id,user_id,employee_code,department_id,designation_id,reporting_manager_id',
                'user.employee.department:id,name',
                'user.employee.designation:id,name',
                'shift:id,name,short_code,color',
            ])
            ->whereBetween('clock_in_time', [$startOfMonthUtc, $endOfMonthUtc])
            ->orderByDesc('clock_in_time');

        $this->applyAttendanceViewScope($recordsQuery, $attScope, $actor, $managedUserIds);

        if ($reportingTeam && $actor) {
            $recordsQuery->whereHas('user.employee', fn ($e) => $e->where('reporting_manager_id', $actor->id));
        }
        if ($search !== '') {
            $recordsQuery->where(function ($q) use ($search) {
                $q->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('user.employee', fn ($e) => $e->where('employee_code', 'like', "%{$search}%"))
                    ->orWhere('clock_in_ip', 'like', "%{$search}%");
            });
        }
        if ($departmentId) {
            $recordsQuery->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
        }
        if ($designationId) {
            $recordsQuery->whereHas('user.employee', fn ($e) => $e->where('designation_id', $designationId));
        }
        if ($employeeId) {
            $recordsQuery->where('user_id', $employeeId);
        }
        if ($flag === 'late') {
            $recordsQuery->where('late', true);
        } elseif ($flag === 'half_day') {
            $recordsQuery->where('half_day', true);
        }
        if ($sourceFilter !== 'all') {
            $recordsQuery->where('source', $sourceFilter);
        }
        if ($date !== '') {
            $dStart = Carbon::parse($date, $tz)->startOfDay()->setTimezone('UTC');
            $dEnd = Carbon::parse($date, $tz)->endOfDay()->setTimezone('UTC');
            $recordsQuery->whereBetween('clock_in_time', [$dStart, $dEnd]);
        }

        $records = $recordsQuery->paginate($perPage)->withQueryString()->through(function (Attendance $att) use ($tz, $actor, $isSuper, $editScope, $deleteScope, $managedLookup) {
            $inLocal = $att->clock_in_time?->copy()->setTimezone($tz);
            $outLocal = $att->clock_out_time?->copy()->setTimezone($tz);
            $mins = ($inLocal && $outLocal && $outLocal->greaterThan($inLocal))
                ? $inLocal->diffInMinutes($outLocal)
                : 0;
            $isBiometric = $this->isBiometricRecord($att);
            $isDirectReport = isset($managedLookup[(int) $att->user_id]);

            return [
                'id' => $att->id,
                'user_id' => $att->user_id,
                'employee_profile_id' => $att->user?->employee?->id,
                'employee_code' => $att->user?->employee?->employee_code ?? ('EMP-' . $att->user_id),
                'employee' => $att->user?->name ?? 'Unknown',
                'employee_image' => $att->user?->image_url,
                'employee_initials' => $att->user?->initials ?? 'U',
                'department' => $att->user?->employee?->department?->name ?? '—',
                'designation' => $att->user?->employee?->designation?->name ?? '—',
                'shift_id' => $att->shift_id,
                'shift' => $att->shift?->name ?? 'General Shift',
                'shift_color' => $att->shift?->color ?? '#2563eb',
                'date' => $inLocal?->format('Y-m-d') ?? '',
                'date_formatted' => $inLocal?->format('d M Y') ?? '',
                'weekday' => $inLocal?->format('D') ?? '',
                'clock_in' => $inLocal?->format('H:i') ?? '',
                'clock_in_label' => $inLocal?->format('h:i A') ?? '—',
                'clock_out' => $outLocal?->format('H:i') ?? '',
                'clock_out_label' => $outLocal ? $outLocal->format('h:i A') : null,
                'duration' => $mins > 0 ? sprintf('%02dh %02dm', intdiv($mins, 60), $mins % 60) : '—',
                'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
                'source' => $att->source ?: ($isBiometric ? 'biometric' : 'manual_admin'),
                'is_biometric' => $isBiometric,
                'device_or_ip' => $att->clock_in_ip,
                'late' => (bool) $att->late,
                'half_day' => (bool) $att->half_day,
                'edit_reason' => $att->edit_reason ?? '',
                'can_edit' => $isSuper || $this->canMutateAttendance($editScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, true),
                'can_delete' => $isSuper || $this->canMutateAttendance($deleteScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, false),
            ];
        });

        // 9. Map Location View
        $mapDate = $date !== '' ? $date : $todayStr;
        $mapLocations = [];
        if ($view === 'by_map_location') {
            $mapStartUtc = Carbon::parse($mapDate, $tz)->startOfDay()->setTimezone('UTC');
            $mapEndUtc = Carbon::parse($mapDate, $tz)->endOfDay()->setTimezone('UTC');

            $mapQuery = Attendance::query()
                ->with(['user:id,name,email,image', 'user.employee.department:id,name'])
                ->whereBetween('clock_in_time', [$mapStartUtc, $mapEndUtc])
                ->whereNotNull('latitude')
                ->whereNotNull('longitude');

            $this->applyAttendanceViewScope($mapQuery, $attScope, $actor, $managedUserIds);

            if ($departmentId) {
                $mapQuery->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
            }
            if ($employeeId) {
                $mapQuery->where('user_id', $employeeId);
            }
            if ($flag === 'late') {
                $mapQuery->where('late', true);
            } elseif ($flag === 'half_day') {
                $mapQuery->where('half_day', true);
            }

            $mapLocations = $mapQuery->orderByDesc('clock_in_time')->get()->map(function (Attendance $att) use ($tz) {
                $inLocal = $att->clock_in_time?->copy()->setTimezone($tz);
                $outLocal = $att->clock_out_time?->copy()->setTimezone($tz);
                return [
                    'id' => $att->id,
                    'user_id' => $att->user_id,
                    'employee' => $att->user?->name ?? 'Unknown',
                    'employee_image' => $att->user?->image_url,
                    'employee_initials' => $att->user?->initials ?? 'U',
                    'department' => $att->user?->employee?->department?->name ?? '-',
                    'clock_in' => $inLocal?->format('h:i A') ?? '',
                    'clock_out' => $outLocal?->format('h:i A') ?? '',
                    'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
                    'latitude' => (float) $att->latitude,
                    'longitude' => (float) $att->longitude,
                    'late' => (bool) $att->late,
                    'half_day' => (bool) $att->half_day,
                ];
            })->values()->all();
        }

        // 10. Rich Audit Logs View (all 22,772 synced biometric & manual audit logs with field diffs, device_sn, IP!)
        $auditLogs = null;
        if ($view === 'audit_logs') {
            $auditQuery = AttendanceAuditLog::query()
                ->with([
                    'user:id,name,email,image',
                    'user.employee:id,user_id,employee_code,department_id,designation_id',
                    'user.employee.department:id,name',
                    'actor:id,name,email,image',
                    'attendance:id,clock_in_time',
                ])
                ->orderByDesc('id');

            if ($employeeId) {
                $auditQuery->where('user_id', $employeeId);
            }
            if ($departmentId) {
                $auditQuery->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
            }
            if ($designationId) {
                $auditQuery->whereHas('user.employee', fn ($e) => $e->where('designation_id', $designationId));
            }
            if ($sourceFilter !== 'all') {
                $auditQuery->where('source', $sourceFilter);
            }
            if ($actionFilter !== 'all') {
                $auditQuery->where('action', $actionFilter);
            }
            if ($search !== '') {
                $auditQuery->where(function ($q) use ($search) {
                    $q->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"))
                        ->orWhere('device_sn', 'like', "%{$search}%")
                        ->orWhere('reason', 'like', "%{$search}%")
                        ->orWhere('ip_address', 'like', "%{$search}%");
                });
            }
            if ($date !== '') {
                $dStart = Carbon::parse($date, $tz)->startOfDay()->setTimezone('UTC');
                $dEnd = Carbon::parse($date, $tz)->endOfDay()->setTimezone('UTC');
                $auditQuery->whereBetween('created_at', [$dStart, $dEnd]);
            }

            $auditLogs = $auditQuery->paginate($perPage)->withQueryString()->through(function (AttendanceAuditLog $log) use ($tz) {
                $attDate = $log->attendance?->clock_in_time?->copy()->setTimezone($tz);
                $logTime = $log->created_at?->copy()->setTimezone($tz);

                return [
                    'id' => $log->id,
                    'attendance_id' => $log->attendance_id,
                    'user_id' => $log->user_id,
                    'employee' => $log->user?->name ?? 'Unknown',
                    'employee_code' => $log->user?->employee?->employee_code ?? ('EMP-' . $log->user_id),
                    'employee_image' => $log->user?->image_url,
                    'employee_initials' => $log->user?->initials ?? 'U',
                    'department' => $log->user?->employee?->department?->name ?? '—',
                    'attendance_date' => $attDate?->format('Y-m-d'),
                    'attendance_date_label' => $attDate?->format('d M Y') ?? ($logTime?->format('d M Y') ?? '—'),
                    'performed_by' => $log->actor?->name ?? ($log->source === 'biometric' ? 'Biometric Machine' : 'System'),
                    'ip_address' => $log->ip_address,
                    'device_sn' => $log->device_sn,
                    'action' => $log->action,
                    'source' => $log->source ?: 'system',
                    'reason' => $log->reason ?? '—',
                    'changes' => $this->formatChangedFields($log->changed_fields, $tz),
                    'created_at' => $logTime?->format('d M Y, h:i A') ?? '',
                ];
            });
        }

        // 11. Today Overview (Asia/Karachi local today!) & Self Clock-In/Out Status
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
        $isTodayRestDay = !$this->isOpenDay($nowLocal, $openDays);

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
                $status = $isHalf ? 'Half Day' : ($isLate ? 'Late' : 'Present');
                $isBio = $this->isBiometricRecord($first);

                $todayOverview[] = [
                    'user_id' => $uid,
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                    'name' => $emp->user?->name ?? 'Employee',
                    'image_url' => $emp->user?->image_url,
                    'initials' => $emp->user?->initials ?? 'U',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => $status,
                    'clock_in' => $first->clock_in_time?->copy()->setTimezone($tz)->format('h:i A') ?? '-',
                    'clock_out' => $last->clock_out_time?->copy()->setTimezone($tz)->format('h:i A') ?? '-',
                    'working_from' => $first->working_from ?: ($first->work_from_type ?: 'office'),
                    'source' => $first->source ?: ($isBio ? 'biometric' : 'manual_admin'),
                    'is_biometric' => $isBio,
                ];
            } elseif ($empLeave) {
                $todayOnLeave++;
                $todayOverview[] = [
                    'user_id' => $uid,
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                    'name' => $emp->user?->name ?? 'Employee',
                    'image_url' => $emp->user?->image_url,
                    'initials' => $emp->user?->initials ?? 'U',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'On Leave (' . ($empLeave->leaveType?->name ?? 'Leave') . ')',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                    'source' => '-',
                    'is_biometric' => false,
                ];
            } elseif ($todayHoliday) {
                $todayOverview[] = [
                    'user_id' => $uid,
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                    'name' => $emp->user?->name ?? 'Employee',
                    'image_url' => $emp->user?->image_url,
                    'initials' => $emp->user?->initials ?? 'U',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'Holiday (' . $todayHoliday->occasion . ')',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                    'source' => '-',
                    'is_biometric' => false,
                ];
            } elseif ($isTodayRestDay) {
                $todayOverview[] = [
                    'user_id' => $uid,
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                    'name' => $emp->user?->name ?? 'Employee',
                    'image_url' => $emp->user?->image_url,
                    'initials' => $emp->user?->initials ?? 'U',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'Weekly Off',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                    'source' => '-',
                    'is_biometric' => false,
                ];
            } else {
                $todayAbsent++;
                $todayOverview[] = [
                    'user_id' => $uid,
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                    'name' => $emp->user?->name ?? 'Employee',
                    'image_url' => $emp->user?->image_url,
                    'initials' => $emp->user?->initials ?? 'U',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'Absent',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                    'source' => '-',
                    'is_biometric' => false,
                ];
            }
        }

        // Self Clock-In / Clock-Out widget state (when enabled in Attendance Settings)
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

        $statsBase = Attendance::query();
        $this->applyAttendanceViewScope($statsBase, $attScope, $actor, $managedUserIds);
        $latestClockIn = (clone $statsBase)->max('clock_in_time');

        $stats = [
            'total' => (clone $statsBase)->count(),
            'late' => (clone $statsBase)->where('late', true)->count(),
            'half_day' => (clone $statsBase)->where('half_day', true)->count(),
            'biometric' => (clone $statsBase)->where('source', 'biometric')->count(),
            'month_present' => $monthPresentPunches,
            'month_late' => $monthLatePunches,
            'month_half_day' => $monthHalfDayPunches,
            'latest_date' => $latestClockIn
                ? Carbon::parse($latestClockIn, 'UTC')->setTimezone($tz)->format('d M Y')
                : 'No records',
        ];

        // Employee filter dropdown options
        $allEmployeesQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));
        $this->applyEmployeeVisibilityScope($allEmployeesQuery, $attScope, $actor, $managedUserIds);

        $allEmployees = $allEmployeesQuery
            ->orderBy('id')
            ->get()
            ->map(fn (Employee $e) => [
                'id' => $e->user_id,
                'name' => $e->user?->name ?? ('Employee #' . $e->id),
                'code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                'designation' => $e->designation?->name ?? '',
                'image_url' => $e->user?->image_url,
                'initials' => $e->user?->initials ?? 'U',
                'department_id' => $e->department_id,
            ])
            ->values()
            ->all();

        $policyNotice = null;
        if ($setting) {
            $activeShift = $setting->defaultShift;
            $startLabel = $activeShift?->office_start_time ?? $setting->office_start_time;
            $endLabel = $activeShift?->office_end_time ?? $setting->office_end_time;
            $shiftLabel = $activeShift
                ? "{$activeShift->name} ({$this->formatTime12($startLabel)} – {$this->formatTime12($endLabel)})"
                : "{$this->formatTime12($startLabel)} – {$this->formatTime12($endLabel)}";

            $policyNotice = [
                'shift_label' => $shiftLabel,
                'timezone' => $tz,
                'late_mark_duration' => (int) ($activeShift?->late_mark_duration ?? $setting->late_mark_duration ?? 20),
                'halfday_mark_time' => ($activeShift?->halfday_mark_time ?? $setting->halfday_mark_time)
                    ? $this->formatTime12($activeShift?->halfday_mark_time ?? $setting->halfday_mark_time)
                    : null,
                'late_mark_count_deduction' => $lateRatio,
                'half_day_count_deduction' => $halfDayRatio,
                'clockin_in_day' => (int) ($activeShift?->clockin_in_day ?? $setting->clockin_in_day ?? 1),
            ];
        }

        return Inertia::render('HR/Attendance/Index', [
            'view' => $view,
            'month' => $month,
            'year' => $year,
            'daysInMonth' => $daysInMonth,
            'dayHeaders' => $dayHeaders,
            'summaryRows' => $summaryRows,
            'hourRows' => $hourRows,
            'byMemberData' => $byMemberData,
            'mapLocations' => $mapLocations,
            'mapDate' => $mapDate,
            'auditLogs' => $auditLogs,
            'records' => $records,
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
            'stats' => $stats,
            'policyNotice' => $policyNotice,
            'reportingTeamCount' => $reportingTeamCount,
            'filters' => [
                'search' => $search,
                'flag' => $flag,
                'source' => $sourceFilter,
                'action_type' => $actionFilter,
                'reporting_team' => $reportingTeam,
                'date' => $date,
                'per_page' => $perPage,
                'department_id' => $departmentId,
                'designation_id' => $designationId,
                'employee_id' => $employeeId,
            ],
            'options' => [
                'employees' => $allEmployees,
                'departments' => Department::orderBy('name')->get(['id', 'name']),
                'designations' => Designation::orderBy('name')->get(['id', 'name']),
                'shifts' => Shift::orderBy('id')->get(['id', 'name', 'short_code', 'color', 'office_start_time', 'office_end_time']),
                'leaveTypes' => LeaveType::orderBy('id')->get(['id', 'name as type_name', 'color', 'paid']),
            ],
            'can' => [
                'view_scope' => $attScope,
                'add' => in_array($addScope, ['all', 'added'], true),
                'edit' => $editScope !== 'none',
                'delete' => $deleteScope !== 'none',
                'view_logs' => $canViewLogs,
                'manage_settings' => $canManageSettings,
            ],
        ]);
    }

    public function showDay(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'date' => ['required', 'date'],
        ]);

        $tz = self::COMPANY_TIMEZONE;
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $attScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance');
        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_attendance');
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_attendance');
        $canViewLogs = $isSuper || PermissionScope::permission($actor, 'view_attendance_logs') === 'all';

        $targetUserId = (int) $validated['user_id'];
        $targetEmp = Employee::with(['department:id,name', 'designation:id,name'])->where('user_id', $targetUserId)->first();
        $isDirectReport = $actor && $targetEmp && (int) $targetEmp->reporting_manager_id === (int) $actor->id;

        if (!$isSuper) {
            if ($attScope === 'none') {
                abort(403);
            }
            if ($attScope === 'owned' && $targetUserId !== (int) $actor?->id && !$isDirectReport) {
                abort(403);
            }
            if (in_array($attScope, ['added', 'both'], true)
                && $targetUserId !== (int) $actor?->id
                && !$isDirectReport
                && (int) ($targetEmp?->added_by ?? 0) !== (int) $actor?->id
            ) {
                abort(403);
            }
        }

        $user = User::findOrFail($targetUserId);
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $startUtc = Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC');
        $endUtc = Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC');

        $entries = Attendance::query()
            ->with('shift:id,name,color,office_start_time,office_end_time')
            ->where('user_id', $user->id)
            ->whereBetween('clock_in_time', [$startUtc, $endUtc])
            ->orderBy('clock_in_time')
            ->get();

        $setting = AttendanceSetting::with('defaultShift')->first();
        $todayStr = Carbon::now($tz)->format('Y-m-d');
        $totalMinutes = $this->calculateEntriesMinutes($entries->all(), $setting, $tz, $todayStr);

        $formattedEntries = $entries->map(function (Attendance $att) use ($tz, $actor, $isSuper, $editScope, $deleteScope, $isDirectReport) {
            $inLocal = $att->clock_in_time?->copy()->setTimezone($tz);
            $outLocal = $att->clock_out_time?->copy()->setTimezone($tz);
            $mins = ($inLocal && $outLocal && $outLocal->greaterThan($inLocal))
                ? $inLocal->diffInMinutes($outLocal)
                : 0;
            $isBio = $this->isBiometricRecord($att);

            return [
                'id' => $att->id,
                'user_id' => $att->user_id,
                'date' => $inLocal?->format('Y-m-d') ?? '',
                'shift_id' => $att->shift_id,
                'shift' => $att->shift?->name ?? 'General Shift',
                'shift_color' => $att->shift?->color ?? '#2563eb',
                'clock_in' => $inLocal?->format('H:i') ?? '',
                'clock_in_label' => $inLocal?->format('h:i:s A') ?? '—',
                'clock_out' => $outLocal?->format('H:i') ?? '',
                'clock_out_label' => $outLocal ? $outLocal->format('h:i:s A') : 'Not Clocked Out',
                'not_clocked_out' => !$outLocal,
                'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
                'source' => $att->source ?: ($isBio ? 'biometric' : 'manual_admin'),
                'is_biometric' => $isBio,
                'clock_in_ip' => $att->clock_in_ip,
                'clock_out_ip' => $att->clock_out_ip,
                'latitude' => $att->latitude ? (float) $att->latitude : null,
                'longitude' => $att->longitude ? (float) $att->longitude : null,
                'late' => (bool) $att->late,
                'half_day' => (bool) $att->half_day,
                'edit_reason' => $att->edit_reason ?? '',
                'duration' => $mins > 0 ? sprintf('%02dh %02dm', intdiv($mins, 60), $mins % 60) : 'Active',
                'can_edit' => $isSuper || $this->canMutateAttendance($editScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, true),
                'can_delete' => $isSuper || $this->canMutateAttendance($deleteScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, false),
            ];
        })->values()->all();

        $logs = [];
        if ($canViewLogs && $entries->isNotEmpty()) {
            $attendanceIds = $entries->pluck('id')->all();
            $logs = AttendanceAuditLog::query()
                ->with('actor:id,name')
                ->whereIn('attendance_id', $attendanceIds)
                ->orderByDesc('id')
                ->limit(30)
                ->get()
                ->map(fn (AttendanceAuditLog $log) => [
                    'id' => $log->id,
                    'action' => $log->action,
                    'source' => $log->source ?: 'system',
                    'device_sn' => $log->device_sn,
                    'ip_address' => $log->ip_address,
                    'performed_by' => $log->actor?->name ?? ($log->source === 'biometric' ? 'Biometric Machine' : 'System'),
                    'reason' => $log->reason ?? '—',
                    'changes' => $this->formatChangedFields($log->changed_fields, $tz),
                    'created_at' => $log->created_at?->copy()->setTimezone($tz)->format('d M Y, h:i:s A') ?? '',
                ])
                ->values()
                ->all();
        }

        $maxClockIns = (int) ($setting?->defaultShift?->clockin_in_day ?? $setting?->clockin_in_day ?? 1);

        return response()->json([
            'user_id' => $user->id,
            'employee_profile_id' => $targetEmp?->id,
            'employee_code' => $targetEmp?->employee_code ?? ('EMP-' . $user->id),
            'employee' => $user->name,
            'employee_image' => $user->image_url,
            'employee_initials' => $user->initials,
            'department' => $targetEmp?->department?->name ?? '—',
            'designation' => $targetEmp?->designation?->name ?? '—',
            'date' => $dateStr,
            'date_formatted' => Carbon::parse($dateStr, $tz)->format('l, d M Y'),
            'total_hours' => sprintf('%02dh %02dm', intdiv($totalMinutes, 60), $totalMinutes % 60),
            'can_add_more' => $maxClockIns <= 0 || $entries->count() < $maxClockIns,
            'entries' => $formattedEntries,
            'audit_logs' => $logs,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $addScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'add_attendance');
        if (!in_array($addScope, ['all', 'added'], true)) {
            abort(403, 'You do not have permission to mark attendance.');
        }

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'work_from_type' => ['nullable', 'in:office,home,other'],
            'auto_detect_flags' => ['nullable', 'boolean'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ]);

        $tz = self::COMPANY_TIMEZONE;
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $clockInLocal = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz);
        $clockOutLocal = !empty($validated['clock_out_time'])
            ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz)
            : null;

        if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $clockInUtc = $clockInLocal->copy()->setTimezone('UTC');
        $clockOutUtc = $clockOutLocal?->copy()->setTimezone('UTC');
        $dayStartUtc = Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC');
        $dayEndUtc = Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC');

        $overwrite = (bool) ($validated['overwrite_attendance'] ?? false);
        $setting = AttendanceSetting::with('defaultShift')->first();
        $shiftId = $validated['shift_id'] ?? $this->resolveShiftId((int) $validated['user_id'], $dateStr, $setting);
        $shift = $shiftId ? Shift::find($shiftId) : $setting?->defaultShift;
        $maxClockIns = (int) ($shift?->clockin_in_day ?? $setting?->clockin_in_day ?? 1);

        $existing = Attendance::query()
            ->where('user_id', $validated['user_id'])
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->get();

        if (!$overwrite) {
            if ($maxClockIns > 0 && $existing->count() >= $maxClockIns) {
                return back()->withErrors([
                    'date' => "Maximum clock-ins per day ({$maxClockIns}) reached. Enable overwrite to replace existing records.",
                ]);
            }

            if ($clockOutUtc) {
                foreach ($existing as $att) {
                    if ($att->clock_in_time && $att->clock_out_time) {
                        if ($clockInUtc->lt($att->clock_out_time) && $clockOutUtc->gt($att->clock_in_time)) {
                            return back()->withErrors([
                                'clock_in_time' => 'Clock-in/out interval overlaps with an existing attendance record on this date.',
                            ]);
                        }
                    }
                }
            }
        }

        [$late, $halfDay] = $this->resolveLateAndHalfDayFlags(
            $clockInLocal,
            $shift,
            $setting,
            !empty($validated['auto_detect_flags']),
            (bool) ($validated['late'] ?? false),
            (bool) ($validated['half_day'] ?? false)
        );

        $workFromType = $validated['work_from_type']
            ?? (in_array($validated['working_from'] ?? 'office', ['office', 'home', 'other'], true) ? ($validated['working_from'] ?? 'office') : 'other');
        $workingFrom = $validated['working_from'] ?? $workFromType;

        DB::transaction(function () use ($validated, $dateStr, $clockInUtc, $clockOutUtc, $dayStartUtc, $dayEndUtc, $overwrite, $shiftId, $shift, $halfDay, $late, $workFromType, $workingFrom, $request, $actor) {
            if ($overwrite) {
                $oldRows = Attendance::where('user_id', $validated['user_id'])
                    ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
                    ->get();
                foreach ($oldRows as $oldRow) {
                    $this->logAudit($oldRow, 'deleted', $actor?->id, $request->ip(), 'Replaced via overwrite', $oldRow->toArray(), null, null);
                    $oldRow->delete();
                }
            }

            $attendance = Attendance::create([
                'user_id' => $validated['user_id'],
                'added_by' => $actor?->id,
                'shift_id' => $shiftId,
                'clock_in_time' => $clockInUtc,
                'clock_out_time' => $clockOutUtc,
                'shift_start_time' => $shift ? "{$dateStr} {$shift->office_start_time}" : null,
                'shift_end_time' => $shift ? "{$dateStr} {$shift->office_end_time}" : null,
                'working_from' => $workingFrom,
                'work_from_type' => $workFromType,
                'source' => 'manual_admin',
                'late' => $late,
                'half_day' => $halfDay,
                'overwrite_attendance' => $overwrite,
                'clock_in_ip' => $request->ip(),
                'clock_out_ip' => $clockOutUtc ? $request->ip() : null,
            ]);

            $this->logAudit($attendance, 'created', $actor?->id, $request->ip(), 'Initial record creation', null, $attendance->toArray(), null);
        });

        return back()->with('success', 'Attendance marked successfully.');
    }

    public function update(Request $request, Attendance $attendance): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_attendance');

        $isDirectReport = $actor && Employee::where('user_id', $attendance->user_id)->where('reporting_manager_id', $actor->id)->exists();
        if (!$isSuper && !$this->canMutateAttendance($editScope, $actor?->id, $attendance->user_id, $attendance->added_by, $isDirectReport, true)) {
            abort(403, 'You do not have permission to edit this attendance record.');
        }

        $validated = $request->validate([
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'work_from_type' => ['nullable', 'in:office,home,other'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'edit_reason' => ['nullable', 'string', 'max:500'],
        ]);

        $tz = self::COMPANY_TIMEZONE;
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $clockInLocal = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz);
        $clockOutLocal = !empty($validated['clock_out_time'])
            ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz)
            : null;

        if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $clockInUtc = $clockInLocal->copy()->setTimezone('UTC');
        $clockOutUtc = $clockOutLocal?->copy()->setTimezone('UTC');

        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);
        $oldValues = $attendance->toArray();

        $workFromType = $validated['work_from_type']
            ?? (in_array($validated['working_from'] ?? '', ['office', 'home', 'other'], true) ? $validated['working_from'] : ($attendance->work_from_type ?: 'office'));

        $attendance->update([
            'shift_id' => array_key_exists('shift_id', $validated) ? ($validated['shift_id'] ?: $attendance->shift_id) : $attendance->shift_id,
            'clock_in_time' => $clockInUtc,
            'clock_out_time' => $clockOutUtc,
            'working_from' => $validated['working_from'] ?? $attendance->working_from,
            'work_from_type' => $workFromType,
            'late' => $late,
            'half_day' => $halfDay,
            'edit_reason' => $validated['edit_reason'] ?? $attendance->edit_reason,
            'clock_out_ip' => $clockOutUtc ? ($attendance->clock_out_ip ?: $request->ip()) : null,
        ]);

        $freshValues = $attendance->fresh()->toArray();
        $changedFields = $this->computeDiff($oldValues, $freshValues);

        $this->logAudit(
            $attendance,
            'updated',
            $actor?->id,
            $request->ip(),
            !empty($validated['edit_reason']) ? $validated['edit_reason'] : 'Manual adjustment by administrator',
            $oldValues,
            $freshValues,
            $changedFields
        );

        return back()->with('success', 'Attendance updated successfully.');
    }

    public function destroy(Request $request, Attendance $attendance): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_attendance');

        $isDirectReport = $actor && Employee::where('user_id', $attendance->user_id)->where('reporting_manager_id', $actor->id)->exists();
        if (!$isSuper && !$this->canMutateAttendance($deleteScope, $actor?->id, $attendance->user_id, $attendance->added_by, $isDirectReport, false)) {
            abort(403, 'You do not have permission to delete this attendance record.');
        }

        $reason = trim((string) $request->input('reason', 'Attendance record deleted'));
        $this->logAudit($attendance, 'deleted', $actor?->id, $request->ip(), $reason, $attendance->toArray(), null, null);
        $attendance->delete();

        return back()->with('success', 'Attendance record deleted.');
    }

    public function bulkMark(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $addScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'add_attendance');
        if (!in_array($addScope, ['all', 'added'], true)) {
            abort(403, 'You do not have permission to bulk mark attendance.');
        }

        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'mark_as' => ['nullable', 'in:attendance,leave'],
            'mark_by' => ['nullable', 'in:date_range,month'],
            'month' => ['nullable', 'integer', 'min:1', 'max:12'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'leave_type_id' => ['nullable', 'integer', 'exists:leave_types,id'],
            'leave_duration' => ['nullable', 'in:single,full day,half day'],
            'start_date' => ['required_unless:mark_by,month', 'nullable', 'date'],
            'end_date' => ['required_unless:mark_by,month', 'nullable', 'date'],
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'clock_in_time' => ['required_unless:mark_as,leave', 'nullable', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ]);

        $tz = self::COMPANY_TIMEZONE;
        $markAs = $validated['mark_as'] ?? 'attendance';
        $markBy = $validated['mark_by'] ?? 'date_range';

        if ($markBy === 'month') {
            $m = (int) ($validated['month'] ?? Carbon::now($tz)->month);
            $y = (int) ($validated['year'] ?? Carbon::now($tz)->year);
            $start = Carbon::create($y, $m, 1, 0, 0, 0, $tz)->startOfDay();
            $end = $start->copy()->endOfMonth()->startOfDay();
        } else {
            $start = Carbon::parse($validated['start_date'], $tz)->startOfDay();
            $end = Carbon::parse($validated['end_date'], $tz)->startOfDay();
            if ($end->lt($start)) {
                return back()->withErrors(['end_date' => 'End date must be on or after start date.']);
            }
        }

        if ($start->diffInDays($end) > 31) {
            return back()->withErrors(['end_date' => 'Bulk mark range cannot exceed 31 days.']);
        }

        if ($markAs === 'attendance' && !empty($validated['clock_out_time']) && !empty($validated['clock_in_time'])) {
            $sampleIn = Carbon::parse($start->format('Y-m-d') . ' ' . $validated['clock_in_time'], $tz);
            $sampleOut = Carbon::parse($start->format('Y-m-d') . ' ' . $validated['clock_out_time'], $tz);
            if ($sampleOut->lessThanOrEqualTo($sampleIn)) {
                return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
            }
        }

        $setting = AttendanceSetting::with('defaultShift')->first();
        $openDays = $this->resolveOpenDays($setting);

        $holidays = Holiday::query()
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->flip();

        $employeesByUser = Employee::whereIn('user_id', $validated['user_ids'])->get()->keyBy('user_id');

        $approvedLeaves = Leave::query()
            ->whereIn('user_id', $validated['user_ids'])
            ->where('status', 'approved')
            ->whereBetween('leave_date', [$start->toDateString(), $end->toDateString()])
            ->get()
            ->groupBy('user_id');

        $overwrite = (bool) ($validated['overwrite_attendance'] ?? false);
        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);
        $created = 0;

        DB::transaction(function () use ($validated, $start, $end, $holidays, $employeesByUser, $approvedLeaves, $openDays, $overwrite, $markAs, $halfDay, $late, $setting, $request, $actor, $tz, &$created) {
            $period = CarbonPeriod::create($start, $end);

            foreach ($validated['user_ids'] as $userId) {
                $emp = $employeesByUser->get($userId);
                $joiningDateStr = $emp?->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;
                $userLeaves = $approvedLeaves->get($userId)?->keyBy(fn ($l) => Carbon::parse($l->leave_date)->format('Y-m-d')) ?? collect();
                $groupToken = Str::random(16);

                foreach ($period as $date) {
                    $dateStr = $date->format('Y-m-d');
                    if (isset($holidays[$dateStr])) {
                        continue;
                    }
                    if ($joiningDateStr && $dateStr < $joiningDateStr) {
                        continue;
                    }
                    if ($this->isDayOff($date, null, $openDays)) {
                        continue;
                    }

                    $dayStartUtc = Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC');
                    $dayEndUtc = Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC');

                    if ($markAs === 'leave') {
                        $leaveType = isset($validated['leave_type_id'])
                            ? LeaveType::find($validated['leave_type_id'])
                            : LeaveType::first();
                        if (!$leaveType) {
                            continue;
                        }
                        if ($overwrite) {
                            Attendance::where('user_id', $userId)->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->delete();
                            Leave::where('user_id', $userId)->whereDate('leave_date', $dateStr)->delete();
                        } elseif ($userLeaves->has($dateStr)) {
                            continue;
                        }

                        $rawDur = $validated['leave_duration'] ?? 'single';
                        $isMulti = $start->toDateString() !== $end->toDateString() && $rawDur !== 'half day';

                        Leave::create([
                            'user_id' => $userId,
                            'leave_type_id' => $leaveType->id,
                            'paid' => (bool) $leaveType->paid,
                            'group_token' => $isMulti ? $groupToken : null,
                            'leave_date' => $dateStr,
                            'duration' => $rawDur === 'half day' ? 'half day' : ($isMulti ? 'multiple' : 'single'),
                            'half_day_type' => $rawDur === 'half day' ? 'first_half' : null,
                            'status' => 'approved',
                            'added_by' => $actor?->id,
                            'approved_by' => $actor?->id,
                            'approved_at' => now(),
                            'reason' => 'Marked manually via Bulk Attendance',
                        ]);
                        $created++;
                        continue;
                    }

                    if ($userLeaves->has($dateStr)) {
                        continue;
                    }

                    $exists = Attendance::where('user_id', $userId)
                        ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
                        ->exists();

                    if ($exists && !$overwrite) {
                        continue;
                    }
                    if ($exists && $overwrite) {
                        Attendance::where('user_id', $userId)
                            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
                            ->delete();
                    }

                    $clockInUtc = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz)->setTimezone('UTC');
                    $clockOutUtc = !empty($validated['clock_out_time'])
                        ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz)->setTimezone('UTC')
                        : null;

                    $attendance = Attendance::create([
                        'user_id' => $userId,
                        'added_by' => $actor?->id,
                        'shift_id' => $validated['shift_id'] ?? $this->resolveShiftId((int) $userId, $dateStr, $setting),
                        'clock_in_time' => $clockInUtc,
                        'clock_out_time' => $clockOutUtc,
                        'working_from' => $validated['working_from'] ?? 'office',
                        'work_from_type' => in_array($validated['working_from'] ?? 'office', ['office', 'home', 'other'], true) ? ($validated['working_from'] ?? 'office') : 'office',
                        'source' => 'bulk',
                        'late' => $late,
                        'half_day' => $halfDay,
                        'overwrite_attendance' => $overwrite,
                        'clock_in_ip' => $request->ip(),
                        'clock_out_ip' => $clockOutUtc ? $request->ip() : null,
                    ]);
                    $this->logAudit($attendance, 'bulk_marked', $actor?->id, $request->ip(), 'Bulk attendance marked', null, $attendance->toArray(), null);
                    $created++;
                }
            }
        });

        $label = $markAs === 'leave' ? 'leave' : 'attendance';

        return back()->with('success', "Bulk {$label} marked for {$created} entries.");
    }

    public function selfClockIn(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $setting = AttendanceSetting::with('defaultShift')->first();
        if (!$actor || !$setting || !$setting->employee_clock_in_out) {
            abort(403, 'Employee self clock-in is disabled by administrator.');
        }

        $validated = $request->validate([
            'working_from' => ['nullable', 'string', 'max:100'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
        ]);

        $tz = self::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $dateStr = $nowLocal->format('Y-m-d');
        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $todayAtts = Attendance::where('user_id', $actor->id)
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->get();

        if ($todayAtts->contains(fn (Attendance $a) => $a->clock_out_time === null)) {
            return back()->withErrors(['clock_in' => 'You already have an active clock-in session today.']);
        }

        $shiftId = $this->resolveShiftId($actor->id, $dateStr, $setting);
        $shift = $shiftId ? Shift::find($shiftId) : $setting->defaultShift;
        $maxClockIns = (int) ($shift?->clockin_in_day ?? $setting->clockin_in_day ?? 1);

        if ($maxClockIns > 0 && $todayAtts->count() >= $maxClockIns) {
            return back()->withErrors(['clock_in' => "Maximum daily clock-in limit ({$maxClockIns}) reached."]);
        }

        [$late, $halfDay] = $this->resolveLateAndHalfDayFlags($nowLocal, $shift, $setting, true, false, false);
        $workingFrom = $validated['working_from'] ?? 'office';

        $attendance = Attendance::create([
            'user_id' => $actor->id,
            'added_by' => $actor->id,
            'shift_id' => $shiftId,
            'clock_in_time' => $nowLocal->copy()->setTimezone('UTC'),
            'working_from' => $workingFrom,
            'work_from_type' => in_array($workingFrom, ['office', 'home', 'other'], true) ? $workingFrom : 'other',
            'source' => 'employee_self',
            'late' => $late,
            'half_day' => $halfDay,
            'clock_in_ip' => $request->ip(),
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ]);

        $this->logAudit($attendance, 'created', $actor->id, $request->ip(), 'Employee self clock-in', null, $attendance->toArray(), null);

        return back()->with('success', 'Clocked in at ' . $nowLocal->format('h:i A') . '.');
    }

    public function selfClockOut(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $setting = AttendanceSetting::first();
        if (!$actor || !$setting || !$setting->employee_clock_in_out) {
            abort(403, 'Employee self clock-out is disabled by administrator.');
        }

        $tz = self::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $openPunch = Attendance::where('user_id', $actor->id)
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->whereNull('clock_out_time')
            ->latest('clock_in_time')
            ->first();

        if (!$openPunch) {
            return back()->withErrors(['clock_out' => 'No active clock-in found for today.']);
        }

        $oldValues = $openPunch->toArray();
        $openPunch->update([
            'clock_out_time' => $nowLocal->copy()->setTimezone('UTC'),
            'clock_out_ip' => $request->ip(),
        ]);
        $fresh = $openPunch->fresh()->toArray();

        $this->logAudit(
            $openPunch,
            'updated',
            $actor->id,
            $request->ip(),
            'Employee self clock-out',
            $oldValues,
            $fresh,
            $this->computeDiff($oldValues, $fresh)
        );

        return back()->with('success', 'Clocked out at ' . $nowLocal->format('h:i A') . '.');
    }

    public function export(Request $request): StreamedResponse
    {
        $tz = self::COMPANY_TIMEZONE;
        $now = Carbon::now($tz);
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        $departmentId = $request->query('department_id') && is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $designationId = $request->query('designation_id') && is_numeric($request->query('designation_id')) ? (int) $request->query('designation_id') : null;
        $employeeId = $request->query('employee_id') && is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $flag = (string) $request->query('flag', 'all');
        $source = (string) $request->query('source', 'all');

        $startUtc = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->startOfDay()->setTimezone('UTC');
        $endUtc = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->endOfMonth()->endOfDay()->setTimezone('UTC');

        $query = Attendance::query()
            ->with(['user:id,name', 'user.employee:id,user_id,employee_code,department_id', 'user.employee.department:id,name', 'shift:id,name'])
            ->whereBetween('clock_in_time', [$startUtc, $endUtc])
            ->orderBy('clock_in_time');

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $attScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance');
        $managedUserIds = $actor
            ? Employee::where('reporting_manager_id', $actor->id)->pluck('user_id')->map(fn ($id) => (int) $id)->all()
            : [];
        $this->applyAttendanceViewScope($query, $attScope, $actor, $managedUserIds);

        if ($departmentId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
        }
        if ($designationId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('designation_id', $designationId));
        }
        if ($employeeId) {
            $query->where('user_id', $employeeId);
        }
        if ($flag === 'late') {
            $query->where('late', true);
        } elseif ($flag === 'half_day') {
            $query->where('half_day', true);
        }
        if ($source !== 'all' && $source !== '') {
            $query->where('source', $source);
        }

        $rows = $query->get();
        $filename = "attendance-{$year}-" . str_pad((string) $month, 2, '0', STR_PAD_LEFT) . '.csv';

        return response()->streamDownload(function () use ($rows, $tz) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Employee Code', 'Employee', 'Department', 'Date (PKT)', 'Clock In (PKT)', 'Clock Out (PKT)', 'Shift', 'Working From', 'Late', 'Half Day', 'Source', 'Device / IP']);
            foreach ($rows as $row) {
                $inLocal = $row->clock_in_time?->copy()->setTimezone($tz);
                $outLocal = $row->clock_out_time?->copy()->setTimezone($tz);
                fputcsv($handle, [
                    $row->user?->employee?->employee_code ?? ('EMP-' . $row->user_id),
                    $row->user?->name ?? 'Unknown',
                    $row->user?->employee?->department?->name ?? '—',
                    $inLocal?->format('Y-m-d') ?? '',
                    $inLocal?->format('h:i A') ?? '',
                    $outLocal?->format('h:i A') ?? '',
                    $row->shift?->name ?? 'General Shift',
                    $row->working_from ?: ($row->work_from_type ?: 'office'),
                    $row->late ? 'Yes' : 'No',
                    $row->half_day ? 'Yes' : 'No',
                    $row->source ?? 'web',
                    $row->clock_in_ip ?? '',
                ]);
            }
            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function importTemplate(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['employee_email', 'date', 'clock_in', 'clock_out', 'working_from', 'late', 'half_day']);
            fputcsv($handle, ['employee@example.com', Carbon::now(self::COMPANY_TIMEZONE)->format('Y-m-d'), '09:00', '17:30', 'office', 'no', 'no']);
            fclose($handle);
        }, 'attendance-import-template.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function importStore(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');
        if (!$handle) {
            return back()->withErrors(['file' => 'Unable to read uploaded CSV file.']);
        }

        $header = fgetcsv($handle);
        if (!$header) {
            fclose($handle);
            return back()->withErrors(['file' => 'CSV file is empty.']);
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $imported = 0;
        $skipped = 0;
        $setting = AttendanceSetting::with('defaultShift')->first();
        $tz = self::COMPANY_TIMEZONE;
        $actor = $request->user();

        DB::transaction(function () use ($handle, $header, $setting, $tz, $request, $actor, &$imported, &$skipped) {
            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) !== count($header)) {
                    $skipped++;
                    continue;
                }
                $data = array_combine($header, $row);
                $email = trim((string) ($data['employee_email'] ?? ''));
                $dateStr = trim((string) ($data['date'] ?? ''));
                $clockInStr = trim((string) ($data['clock_in'] ?? ''));

                if ($email === '' || $dateStr === '' || $clockInStr === '') {
                    $skipped++;
                    continue;
                }

                $user = User::where('email', $email)->first();
                if (!$user) {
                    $skipped++;
                    continue;
                }

                try {
                    $clockInLocal = Carbon::parse($dateStr . ' ' . $clockInStr, $tz);
                    $clockOutStr = trim((string) ($data['clock_out'] ?? ''));
                    $clockOutLocal = $clockOutStr !== '' ? Carbon::parse($dateStr . ' ' . $clockOutStr, $tz) : null;
                    if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
                        $skipped++;
                        continue;
                    }
                } catch (\Throwable) {
                    $skipped++;
                    continue;
                }

                $halfDay = in_array(strtolower(trim((string) ($data['half_day'] ?? 'no'))), ['yes', '1', 'true'], true);
                $late = $halfDay ? false : in_array(strtolower(trim((string) ($data['late'] ?? 'no'))), ['yes', '1', 'true'], true);
                $workingFrom = trim((string) ($data['working_from'] ?? 'office')) ?: 'office';

                $attendance = Attendance::create([
                    'user_id' => $user->id,
                    'added_by' => $actor?->id,
                    'shift_id' => $this->resolveShiftId($user->id, $clockInLocal->format('Y-m-d'), $setting),
                    'clock_in_time' => $clockInLocal->copy()->setTimezone('UTC'),
                    'clock_out_time' => $clockOutLocal?->copy()->setTimezone('UTC'),
                    'working_from' => $workingFrom,
                    'work_from_type' => in_array($workingFrom, ['office', 'home', 'other'], true) ? $workingFrom : 'other',
                    'source' => 'import',
                    'late' => $late,
                    'half_day' => $halfDay,
                    'clock_in_ip' => $request->ip(),
                ]);

                $this->logAudit($attendance, 'imported', $actor?->id, $request->ip(), 'CSV attendance import', null, $attendance->toArray(), null);
                $imported++;
            }
        });

        fclose($handle);

        return back()->with('success', "Imported {$imported} attendance records ({$skipped} skipped).");
    }

    /**
     * @return array<int, int>
     */
    private function resolveOpenDays(?AttendanceSetting $setting): array
    {
        $raw = $setting?->defaultShift?->office_open_days ?? $setting?->office_open_days;
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && !empty($decoded)) {
                return array_map('intval', $decoded);
            }
        } elseif (is_array($raw) && !empty($raw)) {
            return array_map('intval', $raw);
        }

        // Default Mon-Sat (1..6) matching Badarexpo General Shift, or Mon-Fri fallback
        return [1, 2, 3, 4, 5];
    }

    /**
     * Supports both ISO dayOfWeekIso (1=Mon..7=Sun) and Carbon dayOfWeek (0=Sun..6=Sat).
     *
     * @param  array<int, int>  $openDays
     */
    private function isOpenDay(Carbon $date, array $openDays): bool
    {
        if (in_array(0, $openDays, true)) {
            return in_array($date->dayOfWeek, $openDays, true);
        }

        return in_array($date->dayOfWeekIso, $openDays, true);
    }

    /**
     * @param  array<int, int>  $openDays
     */
    private function isDayOff(Carbon $date, ?ShiftSchedule $schedule, array $openDays): bool
    {
        if ($schedule && $schedule->shift) {
            $name = strtolower((string) $schedule->shift->name);
            if (str_contains($name, 'day off') || $name === 'off') {
                return true;
            }
            $shiftOpen = $schedule->shift->office_open_days;
            if (is_array($shiftOpen) && !empty($shiftOpen)) {
                return !$this->isOpenDay($date, array_map('intval', $shiftOpen));
            }
            return false;
        }

        return !$this->isOpenDay($date, $openDays);
    }

    private function resolveShiftId(int $userId, string $dateStr, ?AttendanceSetting $setting): ?int
    {
        $schedule = ShiftSchedule::where('user_id', $userId)
            ->whereDate('date', $dateStr)
            ->first();

        return $schedule?->shift_id ?? $setting?->default_shift_id;
    }

    /**
     * @param  array<int, Attendance>  $atts
     */
    private function calculateEntriesMinutes(array $atts, ?AttendanceSetting $setting, string $tz, string $todayStr): int
    {
        $dayMinutes = 0;
        $officeEndStr = $setting?->defaultShift?->office_end_time ?? $setting?->office_end_time ?? '17:30:00';

        foreach ($atts as $a) {
            if (!$a->clock_in_time) {
                continue;
            }
            $inLocal = $a->clock_in_time->copy()->setTimezone($tz);
            if ($a->clock_out_time) {
                $outLocal = $a->clock_out_time->copy()->setTimezone($tz);
                if ($outLocal->greaterThan($inLocal)) {
                    $dayMinutes += $inLocal->diffInMinutes($outLocal);
                }
            } elseif ($inLocal->format('Y-m-d') < $todayStr) {
                // Past day without explicit clock-out: Badarexpo hourSummaryData caps at shift office_end_time if after clock_in
                $defaultEnd = Carbon::parse($inLocal->format('Y-m-d') . ' ' . $officeEndStr, $tz);
                if ($defaultEnd->greaterThan($inLocal)) {
                    $dayMinutes += $inLocal->diffInMinutes($defaultEnd);
                }
            }
        }

        return $dayMinutes;
    }

    /**
     * @return array{0: bool, 1: bool}
     */
    private function resolveLateAndHalfDayFlags(
        Carbon $clockInLocal,
        ?Shift $shift,
        ?AttendanceSetting $setting,
        bool $autoDetect,
        bool $manualLate,
        bool $manualHalfDay
    ): array {
        if (!$autoDetect) {
            return [$manualHalfDay ? false : $manualLate, $manualHalfDay];
        }

        $dateStr = $clockInLocal->format('Y-m-d');
        $startStr = $shift?->office_start_time ?? $setting?->office_start_time ?? '09:00:00';
        $halfMarkStr = $shift?->halfday_mark_time ?? $setting?->halfday_mark_time;
        $graceMins = (int) ($shift?->late_mark_duration ?? $setting?->late_mark_duration ?? 20);

        $isHalf = false;
        if (!empty($halfMarkStr)) {
            $halfThreshold = Carbon::parse("{$dateStr} {$halfMarkStr}", self::COMPANY_TIMEZONE);
            if ($clockInLocal->greaterThanOrEqualTo($halfThreshold)) {
                $isHalf = true;
            }
        }

        $isLate = false;
        if (!$isHalf) {
            $lateThreshold = Carbon::parse("{$dateStr} {$startStr}", self::COMPANY_TIMEZONE)->addMinutes($graceMins);
            if ($clockInLocal->greaterThan($lateThreshold)) {
                $isLate = true;
            }
        }

        return [$isLate, $isHalf];
    }

    private function isBiometricRecord(Attendance $att): bool
    {
        if ($att->source === 'biometric') {
            return true;
        }
        if (!empty($att->clock_in_ip) && preg_match('/^[A-Z]{2,}[A-Z0-9_-]{4,}$/i', $att->clock_in_ip)) {
            return true;
        }
        return false;
    }

    /**
     * @param  array<int, int>  $managedUserIds
     */
    private function applyEmployeeVisibilityScope($query, string $scope, ?User $actor, array $managedUserIds): void
    {
        if ($scope === 'all') {
            return;
        }
        if (!$actor || $scope === 'none') {
            $query->whereRaw('1 = 0');
            return;
        }

        $allowedUserIds = array_values(array_unique([$actor->id, ...$managedUserIds]));

        if ($scope === 'owned') {
            $query->whereIn('user_id', $allowedUserIds);
        } elseif ($scope === 'added' || $scope === 'both') {
            $query->where(function ($q) use ($actor, $allowedUserIds) {
                $q->whereIn('user_id', $allowedUserIds)
                    ->orWhere('added_by', $actor->id);
            });
        }
    }

    /**
     * @param  array<int, int>  $managedUserIds
     */
    private function applyAttendanceViewScope($query, string $scope, ?User $actor, array $managedUserIds): void
    {
        if ($scope === 'all') {
            return;
        }
        if (!$actor || $scope === 'none') {
            $query->whereRaw('1 = 0');
            return;
        }

        $allowedUserIds = array_values(array_unique([$actor->id, ...$managedUserIds]));

        if ($scope === 'owned') {
            $query->whereIn('user_id', $allowedUserIds);
        } elseif ($scope === 'added') {
            $query->where(function ($q) use ($actor, $managedUserIds) {
                $q->where('added_by', $actor->id)->orWhere('user_id', $actor->id);
                if (!empty($managedUserIds)) {
                    $q->orWhereIn('user_id', $managedUserIds);
                }
            });
        } elseif ($scope === 'both') {
            $query->where(function ($q) use ($actor, $allowedUserIds) {
                $q->whereIn('user_id', $allowedUserIds)->orWhere('added_by', $actor->id);
            });
        }
    }

    private function canMutateAttendance(
        string $scope,
        ?int $actorId,
        ?int $ownerId,
        ?int $addedBy,
        bool $isDirectReport,
        bool $allowReportingManager
    ): bool {
        if ($scope === 'all') {
            return true;
        }
        if (!$actorId || $scope === 'none') {
            return false;
        }
        if ($allowReportingManager && $isDirectReport) {
            return true;
        }
        if ($scope === 'owned') {
            return (int) $ownerId === (int) $actorId;
        }
        if ($scope === 'added') {
            return $addedBy !== null && (int) $addedBy === (int) $actorId;
        }
        if ($scope === 'both') {
            return (int) $ownerId === (int) $actorId || ($addedBy !== null && (int) $addedBy === (int) $actorId);
        }

        return false;
    }

    /**
     * @param  array<string, mixed>|null  $changedFields
     * @return array<int, array{field: string, old: string, new: string}>
     */
    private function formatChangedFields(?array $changedFields, string $tz): array
    {
        if (empty($changedFields) || !is_array($changedFields)) {
            return [];
        }

        $result = [];
        foreach ($changedFields as $field => $diff) {
            if (!is_array($diff)) {
                continue;
            }
            $oldRaw = $diff['old'] ?? null;
            $newRaw = $diff['new'] ?? null;

            $oldLabel = ($oldRaw === null || $oldRaw === '') ? 'empty' : (string) $oldRaw;
            $newLabel = ($newRaw === null || $newRaw === '') ? 'empty' : (string) $newRaw;

            if (in_array($field, ['clock_in_time', 'clock_out_time'], true)) {
                if ($oldLabel !== 'empty') {
                    try {
                        $oldLabel = Carbon::parse($oldLabel, 'UTC')->setTimezone($tz)->format('h:i:s A');
                    } catch (\Throwable) {
                    }
                }
                if ($newLabel !== 'empty') {
                    try {
                        $newLabel = Carbon::parse($newLabel, 'UTC')->setTimezone($tz)->format('h:i:s A');
                    } catch (\Throwable) {
                    }
                }
            } elseif (in_array($field, ['late', 'half_day'], true)) {
                $oldLabel = in_array((string) $oldRaw, ['1', 'yes', 'true'], true) ? 'Yes' : 'No';
                $newLabel = in_array((string) $newRaw, ['1', 'yes', 'true'], true) ? 'Yes' : 'No';
            }

            $result[] = [
                'field' => ucwords(str_replace('_', ' ', (string) $field)),
                'old' => $oldLabel,
                'new' => $newLabel,
            ];
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $oldValues
     * @param  array<string, mixed>  $newValues
     * @return array<string, array{old: mixed, new: mixed}>
     */
    private function computeDiff(array $oldValues, array $newValues): array
    {
        $ignore = ['id', 'created_at', 'updated_at'];
        $diff = [];
        foreach ($newValues as $k => $v) {
            if (in_array($k, $ignore, true)) {
                continue;
            }
            $oldVal = $oldValues[$k] ?? null;
            if ((string) $oldVal !== (string) $v) {
                $diff[$k] = ['old' => $oldVal, 'new' => $v];
            }
        }
        return $diff;
    }

    private function formatTime12(?string $time): string
    {
        if (!$time) {
            return '—';
        }
        try {
            return Carbon::parse($time)->format('h:i A');
        } catch (\Throwable) {
            return $time;
        }
    }

    /**
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     * @param  array<string, mixed>|null  $changedFields
     */
    private function logAudit(
        Attendance $attendance,
        string $action,
        ?int $performedBy,
        ?string $ipAddress,
        ?string $reason,
        ?array $oldValues,
        ?array $newValues,
        ?array $changedFields
    ): void {
        AttendanceAuditLog::create([
            'attendance_id' => $attendance->id,
            'user_id' => $attendance->user_id,
            'performed_by' => $performedBy,
            'ip_address' => $ipAddress,
            'action' => $action,
            'source' => $attendance->source ?? 'manual_admin',
            'reason' => $reason,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'changed_fields' => $changedFields,
        ]);
    }
}
