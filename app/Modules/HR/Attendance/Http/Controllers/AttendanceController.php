<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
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
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $view = (string) $request->query('view', 'summary');
        $allowedViews = ['summary', 'by_member', 'by_hour', 'list', 'by_map_location', 'today', 'audit_logs'];
        if (!in_array($view, $allowedViews, true)) {
            $view = 'summary';
        }

        $now = Carbon::now();
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        if ($month < 1 || $month > 12) {
            $month = $now->month;
        }
        if ($year < 2000 || $year > 2100) {
            $year = $now->year;
        }

        $search = trim((string) $request->query('search', ''));
        $departmentId = $request->query('department_id') ? (int) $request->query('department_id') : null;
        $designationId = $request->query('designation_id') ? (int) $request->query('designation_id') : null;
        $employeeId = $request->query('employee_id') ? (int) $request->query('employee_id') : null;
        $flag = (string) $request->query('flag', 'all'); // all | late | half_day
        if (!in_array($flag, ['all', 'late', 'half_day'], true)) {
            $flag = 'all';
        }
        $date = (string) $request->query('date', '');
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $startOfMonth = Carbon::createFromDate($year, $month, 1)->startOfDay();
        $endOfMonth = $startOfMonth->copy()->endOfMonth()->endOfDay();
        $daysInMonth = $startOfMonth->daysInMonth;
        $todayStr = Carbon::today()->format('Y-m-d');

        $setting = AttendanceSetting::with('defaultShift:id,name,office_start_time,office_end_time')->first();
        $openDays = $this->resolveOpenDays($setting);

        $actor = $request->user();
        $attScope = \App\Modules\Core\Models\PermissionScope::permission($actor, 'view_attendance');
        $canViewLogs = \App\Modules\Core\Models\PermissionScope::permission($actor, 'view_attendance_logs') === 'all';
        if ($view === 'audit_logs' && !$canViewLogs) {
            $view = 'summary';
        }

        // Active employees list for filters & grids
        $employeesQuery = Employee::query()
            ->with(['user:id,name,email,status', 'department:id,name', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));

        if ($attScope === 'owned' && $actor) {
            $employeesQuery->where('user_id', $actor->id);
        } elseif ($attScope === 'added' && $actor) {
            $employeesQuery->where('added_by', $actor->id);
        } elseif ($attScope === 'both' && $actor) {
            $employeesQuery->where(fn ($q) => $q->where('user_id', $actor->id)->orWhere('added_by', $actor->id));
        } elseif ($attScope === 'none') {
            $employeesQuery->whereRaw('1 = 0');
        }

        if ($search !== '') {
            $employeesQuery->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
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
        $userIds = $employees->pluck('user_id')->filter()->values()->all();

        // Holidays in month
        $holidays = Holiday::query()
            ->whereBetween('date', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->get()
            ->keyBy(fn ($h) => Carbon::parse($h->date)->format('Y-m-d'));

        // Approved leaves in month
        $leavesByUserDate = [];
        if (!empty($userIds)) {
            $leaves = Leave::query()
                ->whereIn('user_id', $userIds)
                ->where('status', 'approved')
                ->whereBetween('leave_date', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
                ->get();
            foreach ($leaves as $leave) {
                $d = Carbon::parse($leave->leave_date)->format('Y-m-d');
                $leavesByUserDate[$leave->user_id][$d] = [
                    'type' => $leave->duration === 'half day' ? 'half_leave' : 'leave',
                    'reason' => $leave->reason ?? 'Approved Leave',
                ];
            }
        }

        // Shift schedules in month (to detect day offs)
        $schedulesByUserDate = [];
        if (!empty($userIds)) {
            $schedules = ShiftSchedule::query()
                ->with('shift:id,name,short_code')
                ->whereIn('user_id', $userIds)
                ->whereBetween('date', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
                ->get();
            foreach ($schedules as $sch) {
                $d = Carbon::parse($sch->date)->format('Y-m-d');
                $schedulesByUserDate[$sch->user_id][$d] = $sch;
            }
        }

        // Attendances in month
        $attendancesByUserDate = [];
        if (!empty($userIds)) {
            $monthAttendances = Attendance::query()
                ->with('shift:id,name,short_code')
                ->whereIn('user_id', $userIds)
                ->whereBetween('clock_in_time', [$startOfMonth, $endOfMonth])
                ->orderBy('clock_in_time')
                ->get();

            foreach ($monthAttendances as $att) {
                $d = $att->clock_in_time->format('Y-m-d');
                $attendancesByUserDate[$att->user_id][$d][] = $att;
            }
        }

        // Build summaryRows & hourRows
        $summaryRows = [];
        $hourRows = [];

        foreach ($employees as $emp) {
            $uid = $emp->user_id;
            $joiningDateStr = $emp->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;

            $days = [];
            $hourDays = [];
            $presentCount = 0;
            $lateCount = 0;
            $halfDayCount = 0;
            $absentCount = 0;
            $leaveCount = 0;
            $holidayCount = 0;
            $dayOffCount = 0;
            $totalMinutes = 0;

            for ($day = 1; $day <= $daysInMonth; $day++) {
                $dayCarbon = Carbon::createFromDate($year, $month, $day);
                $dateStr = $dayCarbon->format('Y-m-d');
                $atts = $attendancesByUserDate[$uid][$dateStr] ?? [];

                if ($joiningDateStr && $dateStr < $joiningDateStr) {
                    $days[$day] = ['status' => 'before_joining'];
                    $hourDays[$day] = ['hours' => '-', 'minutes' => 0, 'status' => 'before_joining'];
                    continue;
                }

                if (!empty($atts)) {
                    $first = $atts[0];
                    $isLate = collect($atts)->contains(fn ($a) => (bool) $a->late);
                    $isHalf = collect($atts)->contains(fn ($a) => (bool) $a->half_day);
                    $status = $isHalf ? 'half_day' : ($isLate ? 'late' : 'present');

                    $presentCount++;
                    if ($isLate) {
                        $lateCount++;
                    }
                    if ($isHalf) {
                        $halfDayCount++;
                    }

                    $dayMinutes = 0;
                    foreach ($atts as $a) {
                        if ($a->clock_in_time && $a->clock_out_time) {
                            $dayMinutes += max(0, $a->clock_in_time->diffInMinutes($a->clock_out_time));
                        }
                    }
                    $totalMinutes += $dayMinutes;

                    $days[$day] = [
                        'status' => $status,
                        'attendance_id' => $first->id,
                        'count' => count($atts),
                        'clock_in' => $first->clock_in_time?->format('H:i'),
                        'clock_out' => $first->clock_out_time?->format('H:i'),
                        'working_from' => $first->working_from ?: ($first->work_from_type ?: 'office'),
                        'late' => $isLate,
                        'half_day' => $isHalf,
                        'shift_id' => $first->shift_id,
                    ];

                    $hourDays[$day] = [
                        'hours' => $dayMinutes > 0 ? sprintf('%02d:%02d', intdiv($dayMinutes, 60), $dayMinutes % 60) : '00:00',
                        'minutes' => $dayMinutes,
                        'status' => $status,
                    ];
                } elseif (isset($holidays[$dateStr])) {
                    $holidayCount++;
                    $days[$day] = [
                        'status' => 'holiday',
                        'occasion' => $holidays[$dateStr]->occasion ?? 'Holiday',
                    ];
                    $hourDays[$day] = ['hours' => 'H', 'minutes' => 0, 'status' => 'holiday'];
                } elseif (isset($leavesByUserDate[$uid][$dateStr])) {
                    $leaveCount++;
                    $days[$day] = [
                        'status' => 'leave',
                        'occasion' => $leavesByUserDate[$uid][$dateStr]['reason'],
                    ];
                    $hourDays[$day] = ['hours' => 'L', 'minutes' => 0, 'status' => 'leave'];
                } elseif ($this->isDayOff($dayCarbon, $schedulesByUserDate[$uid][$dateStr] ?? null, $openDays)) {
                    $dayOffCount++;
                    $days[$day] = ['status' => 'day_off'];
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

            $summaryRows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'name' => $emp->user?->name ?? 'Employee #' . $emp->id,
                'department' => $emp->department?->name ?? '-',
                'designation' => $emp->designation?->name ?? '-',
                'days' => $days,
                'totals' => [
                    'present' => $presentCount,
                    'late' => $lateCount,
                    'half_day' => $halfDayCount,
                    'leave' => $leaveCount,
                    'holiday' => $holidayCount,
                    'day_off' => $dayOffCount,
                    'absent' => $absentCount,
                ],
            ];

            $hourRows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'name' => $emp->user?->name ?? 'Employee #' . $emp->id,
                'department' => $emp->department?->name ?? '-',
                'days' => $hourDays,
                'total_minutes' => $totalMinutes,
                'total_hours_formatted' => sprintf('%02dh %02dm', intdiv($totalMinutes, 60), $totalMinutes % 60),
            ];
        }

        // By Member detail (when view === 'by_member')
        $byMemberData = null;
        if ($view === 'by_member') {
            $selectedUserId = $employeeId ?: ($employees->first()?->user_id);
            $selectedEmp = $employees->firstWhere('user_id', $selectedUserId) ?? $employees->first();
            if ($selectedEmp) {
                $uid = $selectedEmp->user_id;
                $memberRow = collect($summaryRows)->firstWhere('user_id', $uid);
                $memberEntries = [];
                for ($day = 1; $day <= $daysInMonth; $day++) {
                    $dayCarbon = Carbon::createFromDate($year, $month, $day);
                    $dateStr = $dayCarbon->format('Y-m-d');
                    $cell = $memberRow['days'][$day] ?? ['status' => 'future'];
                    $atts = $attendancesByUserDate[$uid][$dateStr] ?? [];
                    $dayMinutes = 0;
                    foreach ($atts as $a) {
                        if ($a->clock_in_time && $a->clock_out_time) {
                            $dayMinutes += max(0, $a->clock_in_time->diffInMinutes($a->clock_out_time));
                        }
                    }

                    $memberEntries[] = [
                        'day' => $day,
                        'date' => $dateStr,
                        'date_formatted' => $dayCarbon->format('D, d M Y'),
                        'status' => $cell['status'],
                        'occasion' => $cell['occasion'] ?? null,
                        'clock_in' => $cell['clock_in'] ?? '-',
                        'clock_out' => $cell['clock_out'] ?? '-',
                        'working_from' => $cell['working_from'] ?? '-',
                        'hours' => $dayMinutes > 0 ? sprintf('%02dh %02dm', intdiv($dayMinutes, 60), $dayMinutes % 60) : '-',
                        'attendance_id' => $cell['attendance_id'] ?? null,
                    ];
                }

                $byMemberData = [
                    'user_id' => $uid,
                    'name' => $selectedEmp->user?->name ?? 'Employee',
                    'department' => $selectedEmp->department?->name ?? '-',
                    'designation' => $selectedEmp->designation?->name ?? '-',
                    'totals' => $memberRow['totals'] ?? [
                        'present' => 0, 'late' => 0, 'half_day' => 0,
                        'leave' => 0, 'holiday' => 0, 'day_off' => 0, 'absent' => 0,
                    ],
                    'entries' => $memberEntries,
                ];
            }
        }

        // Paginated list view
        $recordsQuery = Attendance::query()
            ->with(['user:id,name', 'shift:id,name'])
            ->whereBetween('clock_in_time', [$startOfMonth, $endOfMonth])
            ->orderByDesc('clock_in_time');

        $this->applyAttendanceViewScope($recordsQuery, $attScope, $actor);

        if ($search !== '') {
            $recordsQuery->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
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
        if ($date !== '') {
            $recordsQuery->whereDate('clock_in_time', $date);
        }

        $records = $recordsQuery->paginate($perPage)->withQueryString()->through(fn (Attendance $att) => [
            'id' => $att->id,
            'user_id' => $att->user_id,
            'employee' => $att->user?->name ?? 'Unknown',
            'shift_id' => $att->shift_id,
            'shift' => $att->shift?->name ?? 'Default',
            'date' => $att->clock_in_time?->format('Y-m-d') ?? '',
            'date_formatted' => $att->clock_in_time?->format('d M Y') ?? '',
            'clock_in' => $att->clock_in_time?->format('H:i') ?? '',
            'clock_out' => $att->clock_out_time?->format('H:i') ?? '',
            'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
            'source' => $att->source ?? 'web',
            'late' => (bool) $att->late,
            'half_day' => (bool) $att->half_day,
            'edit_reason' => $att->edit_reason ?? '',
        ]);

        // Map Location records
        $mapDate = $date !== '' ? $date : $todayStr;
        $mapLocations = [];
        if ($view === 'by_map_location') {
            $mapQuery = Attendance::query()
                ->with(['user:id,name', 'user.employee.department:id,name'])
                ->whereDate('clock_in_time', $mapDate)
                ->whereNotNull('latitude')
                ->whereNotNull('longitude');

            $this->applyAttendanceViewScope($mapQuery, $attScope, $actor);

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

            $mapLocations = $mapQuery->orderByDesc('clock_in_time')->get()->map(fn (Attendance $att) => [
                'id' => $att->id,
                'user_id' => $att->user_id,
                'employee' => $att->user?->name ?? 'Unknown',
                'department' => $att->user?->employee?->department?->name ?? '-',
                'clock_in' => $att->clock_in_time?->format('H:i') ?? '',
                'clock_out' => $att->clock_out_time?->format('H:i') ?? '',
                'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
                'latitude' => (float) $att->latitude,
                'longitude' => (float) $att->longitude,
                'late' => (bool) $att->late,
                'half_day' => (bool) $att->half_day,
            ])->values()->all();
        }

        // Audit Logs (when view === 'audit_logs')
        $auditLogs = null;
        if ($view === 'audit_logs') {
            $auditQuery = AttendanceAuditLog::query()
                ->with(['user:id,name', 'actor:id,name'])
                ->orderByDesc('created_at');

            if ($employeeId) {
                $auditQuery->where('user_id', $employeeId);
            }
            if ($search !== '') {
                $auditQuery->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            }

            $auditLogs = $auditQuery->paginate($perPage)->withQueryString()->through(fn (AttendanceAuditLog $log) => [
                'id' => $log->id,
                'attendance_id' => $log->attendance_id,
                'employee' => $log->user?->name ?? 'Unknown',
                'performed_by' => $log->actor?->name ?? 'System',
                'action' => $log->action,
                'source' => $log->source,
                'reason' => $log->reason ?? '-',
                'created_at' => $log->created_at?->format('d M Y H:i') ?? '',
            ]);
        }

        // Today overview
        $todayAttendances = Attendance::query()
            ->whereDate('clock_in_time', $todayStr)
            ->get()
            ->groupBy('user_id');

        $todayLeaves = Leave::query()
            ->where('status', 'approved')
            ->whereDate('leave_date', $todayStr)
            ->pluck('user_id')
            ->flip();

        $todayOverview = [];
        $todayPresent = 0;
        $todayLate = 0;
        $todayHalfDay = 0;
        $todayOnLeave = 0;
        $todayAbsent = 0;

        foreach ($employees as $emp) {
            $uid = $emp->user_id;
            $atts = $todayAttendances->get($uid);
            if ($atts && $atts->isNotEmpty()) {
                $first = $atts->first();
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
                $todayOverview[] = [
                    'user_id' => $uid,
                    'name' => $emp->user?->name ?? 'Employee',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => $status,
                    'clock_in' => $first->clock_in_time?->format('H:i') ?? '-',
                    'clock_out' => $first->clock_out_time?->format('H:i') ?? '-',
                    'working_from' => $first->working_from ?: ($first->work_from_type ?: 'office'),
                ];
            } elseif (isset($todayLeaves[$uid])) {
                $todayOnLeave++;
                $todayOverview[] = [
                    'user_id' => $uid,
                    'name' => $emp->user?->name ?? 'Employee',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'On Leave',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                ];
            } else {
                $todayAbsent++;
                $todayOverview[] = [
                    'user_id' => $uid,
                    'name' => $emp->user?->name ?? 'Employee',
                    'department' => $emp->department?->name ?? '-',
                    'designation' => $emp->designation?->name ?? '-',
                    'status' => 'Absent',
                    'clock_in' => '-',
                    'clock_out' => '-',
                    'working_from' => '-',
                ];
            }
        }

        $statsBase = Attendance::query();
        $this->applyAttendanceViewScope($statsBase, $attScope, $actor);
        $latestClockIn = (clone $statsBase)->max('clock_in_time');

        $stats = [
            'total' => (clone $statsBase)->count(),
            'late' => (clone $statsBase)->where('late', true)->count(),
            'half_day' => (clone $statsBase)->where('half_day', true)->count(),
            'latest_date' => $latestClockIn
                ? Carbon::parse($latestClockIn)->format('d M Y')
                : 'No records',
        ];

        $allEmployeesQuery = Employee::query()
            ->with('user:id,name,status')
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));

        if ($attScope === 'owned' && $actor) {
            $allEmployeesQuery->where('user_id', $actor->id);
        } elseif ($attScope === 'added' && $actor) {
            $allEmployeesQuery->where('added_by', $actor->id);
        } elseif ($attScope === 'both' && $actor) {
            $allEmployeesQuery->where(fn ($q) => $q->where('user_id', $actor->id)->orWhere('added_by', $actor->id));
        } elseif ($attScope === 'none') {
            $allEmployeesQuery->whereRaw('1 = 0');
        }

        $allEmployees = $allEmployeesQuery
            ->orderBy('id')
            ->get()
            ->map(fn (Employee $e) => [
                'id' => $e->user_id,
                'name' => $e->user?->name ?? 'Employee #' . $e->id,
                'department_id' => $e->department_id,
            ])
            ->values()
            ->all();

        $policyNotice = null;
        if ($setting) {
            $shiftLabel = $setting->defaultShift
                ? "{$setting->defaultShift->name} ({$setting->defaultShift->office_start_time} - {$setting->defaultShift->office_end_time})"
                : "{$setting->office_start_time} - {$setting->office_end_time}";
            $policyNotice = [
                'shift_label' => $shiftLabel,
                'late_mark_duration' => (int) ($setting->late_mark_duration ?? 0),
                'halfday_mark_time' => $setting->halfday_mark_time,
                'clockin_in_day' => (int) ($setting->clockin_in_day ?? 1),
            ];
        }

        return Inertia::render('HR/Attendance/Index', [
            'view' => $view,
            'month' => $month,
            'year' => $year,
            'daysInMonth' => $daysInMonth,
            'summaryRows' => $summaryRows,
            'hourRows' => $hourRows,
            'byMemberData' => $byMemberData,
            'mapLocations' => $mapLocations,
            'mapDate' => $mapDate,
            'auditLogs' => $auditLogs,
            'records' => $records,
            'todayOverview' => $todayOverview,
            'todayStats' => [
                'total_employees' => count($employees),
                'present' => $todayPresent,
                'late' => $todayLate,
                'half_day' => $todayHalfDay,
                'on_leave' => $todayOnLeave,
                'absent' => $todayAbsent,
            ],
            'stats' => $stats,
            'policyNotice' => $policyNotice,
            'filters' => [
                'search' => $search,
                'flag' => $flag,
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
                'shifts' => Shift::orderBy('name')->get(['id', 'name', 'office_start_time', 'office_end_time']),
                'leaveTypes' => LeaveType::orderBy('name')->get(['id', 'name as type_name']),
            ],
            'can' => [
                'view_scope' => $attScope,
                'add' => \App\Modules\Core\Models\PermissionScope::permission($actor, 'add_attendance') !== 'none',
                'edit' => \App\Modules\Core\Models\PermissionScope::permission($actor, 'edit_attendance') !== 'none',
                'delete' => \App\Modules\Core\Models\PermissionScope::permission($actor, 'delete_attendance') !== 'none',
                'view_logs' => $canViewLogs,
            ],
        ]);
    }

    public function showDay(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'date' => ['required', 'date'],
        ]);

        $actor = $request->user();
        $attScope = \App\Modules\Core\Models\PermissionScope::permission($actor, 'view_attendance');
        if ($attScope === 'none' || ($attScope === 'owned' && (int) $validated['user_id'] !== (int) $actor?->id)) {
            abort(403);
        }

        $user = User::with('employee.department:id,name')->findOrFail($validated['user_id']);
        $date = Carbon::parse($validated['date'])->format('Y-m-d');

        $entries = Attendance::query()
            ->with('shift:id,name')
            ->where('user_id', $user->id)
            ->whereDate('clock_in_time', $date)
            ->orderBy('clock_in_time')
            ->get();

        $totalMinutes = 0;
        $formattedEntries = $entries->map(function (Attendance $att) use (&$totalMinutes) {
            $mins = ($att->clock_in_time && $att->clock_out_time)
                ? max(0, $att->clock_in_time->diffInMinutes($att->clock_out_time))
                : 0;
            $totalMinutes += $mins;

            return [
                'id' => $att->id,
                'shift_id' => $att->shift_id,
                'shift' => $att->shift?->name ?? 'Default',
                'clock_in' => $att->clock_in_time?->format('H:i') ?? '',
                'clock_out' => $att->clock_out_time?->format('H:i') ?? '',
                'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
                'source' => $att->source ?? 'web',
                'late' => (bool) $att->late,
                'half_day' => (bool) $att->half_day,
                'edit_reason' => $att->edit_reason ?? '',
                'duration' => $mins > 0 ? sprintf('%02dh %02dm', intdiv($mins, 60), $mins % 60) : '-',
            ];
        })->values()->all();

        $attendanceIds = $entries->pluck('id')->all();
        $logs = AttendanceAuditLog::query()
            ->with('actor:id,name')
            ->whereIn('attendance_id', $attendanceIds)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn (AttendanceAuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'performed_by' => $log->actor?->name ?? 'System',
                'reason' => $log->reason ?? '-',
                'created_at' => $log->created_at?->format('d M Y H:i') ?? '',
            ])
            ->values()
            ->all();

        return response()->json([
            'employee' => $user->name,
            'department' => $user->employee?->department?->name ?? '-',
            'date' => $date,
            'date_formatted' => Carbon::parse($date)->format('D, d M Y'),
            'total_hours' => sprintf('%02dh %02dm', intdiv($totalMinutes, 60), $totalMinutes % 60),
            'entries' => $formattedEntries,
            'audit_logs' => $logs,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'shift_id' => ['nullable', 'integer', 'exists:employee_shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:50'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ]);

        $clockIn = Carbon::parse($validated['date'] . ' ' . $validated['clock_in_time']);
        $clockOut = !empty($validated['clock_out_time'])
            ? Carbon::parse($validated['date'] . ' ' . $validated['clock_out_time'])
            : null;

        if ($clockOut && $clockOut->lessThanOrEqualTo($clockIn)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $overwrite = (bool) ($validated['overwrite_attendance'] ?? false);
        $setting = AttendanceSetting::first();
        $maxClockIns = (int) ($setting?->clockin_in_day ?? 1);

        $existing = Attendance::query()
            ->where('user_id', $validated['user_id'])
            ->whereDate('clock_in_time', $validated['date'])
            ->get();

        if (!$overwrite) {
            if ($maxClockIns > 0 && $existing->count() >= $maxClockIns) {
                return back()->withErrors([
                    'date' => "Maximum clock-ins per day ({$maxClockIns}) reached. Enable overwrite to replace existing records.",
                ]);
            }

            if ($clockOut) {
                foreach ($existing as $att) {
                    if ($att->clock_in_time && $att->clock_out_time) {
                        if ($clockIn->lt($att->clock_out_time) && $clockOut->gt($att->clock_in_time)) {
                            return back()->withErrors([
                                'clock_in_time' => 'Clock-in/out interval overlaps with an existing attendance record on this date.',
                            ]);
                        }
                    }
                }
            }
        }

        $shiftId = $validated['shift_id'] ?? $this->resolveShiftId($validated['user_id'], $validated['date'], $setting);
        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);

        DB::transaction(function () use ($validated, $clockIn, $clockOut, $overwrite, $shiftId, $halfDay, $late, $request) {
            if ($overwrite) {
                Attendance::where('user_id', $validated['user_id'])
                    ->whereDate('clock_in_time', $validated['date'])
                    ->delete();
            }

            $attendance = Attendance::create([
                'user_id' => $validated['user_id'],
                'shift_id' => $shiftId,
                'clock_in_time' => $clockIn,
                'clock_out_time' => $clockOut,
                'working_from' => $validated['working_from'] ?? 'office',
                'work_from_type' => $validated['working_from'] ?? 'office',
                'source' => 'manual',
                'late' => $late,
                'half_day' => $halfDay,
                'overwrite_attendance' => $overwrite,
                'clock_in_ip' => $request->ip(),
            ]);

            $this->logAudit($attendance, 'created', $request->user()?->id, null, null, $attendance->toArray());
        });

        return back()->with('success', 'Attendance marked successfully.');
    }

    public function update(Request $request, Attendance $attendance): RedirectResponse
    {
        $validated = $request->validate([
            'shift_id' => ['nullable', 'integer', 'exists:employee_shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:50'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'edit_reason' => ['nullable', 'string', 'max:500'],
        ]);

        $clockIn = Carbon::parse($validated['date'] . ' ' . $validated['clock_in_time']);
        $clockOut = !empty($validated['clock_out_time'])
            ? Carbon::parse($validated['date'] . ' ' . $validated['clock_out_time'])
            : null;

        if ($clockOut && $clockOut->lessThanOrEqualTo($clockIn)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);
        $oldValues = $attendance->toArray();

        $attendance->update([
            'shift_id' => $validated['shift_id'] ?? $attendance->shift_id,
            'clock_in_time' => $clockIn,
            'clock_out_time' => $clockOut,
            'working_from' => $validated['working_from'] ?? $attendance->working_from,
            'work_from_type' => $validated['working_from'] ?? $attendance->work_from_type,
            'late' => $late,
            'half_day' => $halfDay,
            'edit_reason' => $validated['edit_reason'] ?? $attendance->edit_reason,
            'clock_out_ip' => $clockOut ? $request->ip() : $attendance->clock_out_ip,
        ]);

        $this->logAudit(
            $attendance,
            'updated',
            $request->user()?->id,
            $validated['edit_reason'] ?? null,
            $oldValues,
            $attendance->fresh()->toArray()
        );

        return back()->with('success', 'Attendance updated successfully.');
    }

    public function destroy(Request $request, Attendance $attendance): RedirectResponse
    {
        $this->logAudit($attendance, 'deleted', $request->user()?->id, null, $attendance->toArray(), null);
        $attendance->delete();

        return back()->with('success', 'Attendance record deleted.');
    }

    public function bulkMark(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'mark_as' => ['nullable', 'in:attendance,leave'],
            'leave_type_id' => ['nullable', 'integer', 'exists:leave_types,id'],
            'leave_duration' => ['nullable', 'in:full day,half day'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'shift_id' => ['nullable', 'integer', 'exists:employee_shifts,id'],
            'clock_in_time' => ['required_unless:mark_as,leave', 'nullable', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:50'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ]);

        $markAs = $validated['mark_as'] ?? 'attendance';
        $start = Carbon::parse($validated['start_date'])->startOfDay();
        $end = Carbon::parse($validated['end_date'])->startOfDay();
        if ($start->diffInDays($end) > 31) {
            return back()->withErrors(['end_date' => 'Bulk mark range cannot exceed 31 days.']);
        }

        if ($markAs === 'attendance' && !empty($validated['clock_out_time']) && !empty($validated['clock_in_time'])) {
            $sampleIn = Carbon::parse($validated['start_date'] . ' ' . $validated['clock_in_time']);
            $sampleOut = Carbon::parse($validated['start_date'] . ' ' . $validated['clock_out_time']);
            if ($sampleOut->lessThanOrEqualTo($sampleIn)) {
                return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
            }
        }

        $setting = AttendanceSetting::first();
        $openDays = $this->resolveOpenDays($setting);

        $holidays = Holiday::query()
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->flip();

        $employeesByUser = Employee::whereIn('user_id', $validated['user_ids'])
            ->get()
            ->keyBy('user_id');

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

        DB::transaction(function () use ($validated, $start, $end, $holidays, $employeesByUser, $approvedLeaves, $openDays, $overwrite, $markAs, $halfDay, $late, $setting, $request, &$created) {
            $period = CarbonPeriod::create($start, $end);
            foreach ($validated['user_ids'] as $userId) {
                $emp = $employeesByUser->get($userId);
                $joiningDateStr = $emp?->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;
                $userLeaves = $approvedLeaves->get($userId)?->keyBy(fn ($l) => Carbon::parse($l->leave_date)->format('Y-m-d')) ?? collect();

                foreach ($period as $date) {
                    $dateStr = $date->format('Y-m-d');
                    if (isset($holidays[$dateStr])) {
                        continue;
                    }
                    if ($joiningDateStr && $dateStr < $joiningDateStr) {
                        continue;
                    }
                    if ($userLeaves->has($dateStr)) {
                        continue;
                    }
                    if ($this->isDayOff($date, null, $openDays)) {
                        continue;
                    }

                    if ($markAs === 'leave') {
                        $leaveTypeId = $validated['leave_type_id'] ?? LeaveType::value('id');
                        if (!$leaveTypeId) {
                            continue;
                        }
                        Leave::create([
                            'user_id' => $userId,
                            'leave_type_id' => $leaveTypeId,
                            'leave_date' => $dateStr,
                            'duration' => $validated['leave_duration'] ?? 'full day',
                            'status' => 'approved',
                            'reason' => 'Bulk marked from Attendance',
                        ]);
                        $created++;
                        continue;
                    }

                    $exists = Attendance::where('user_id', $userId)
                        ->whereDate('clock_in_time', $dateStr)
                        ->exists();

                    if ($exists && !$overwrite) {
                        continue;
                    }

                    if ($exists && $overwrite) {
                        Attendance::where('user_id', $userId)
                            ->whereDate('clock_in_time', $dateStr)
                            ->delete();
                    }

                    $clockIn = Carbon::parse($dateStr . ' ' . $validated['clock_in_time']);
                    $clockOut = !empty($validated['clock_out_time'])
                        ? Carbon::parse($dateStr . ' ' . $validated['clock_out_time'])
                        : null;

                    $attendance = Attendance::create([
                        'user_id' => $userId,
                        'shift_id' => $validated['shift_id'] ?? $this->resolveShiftId($userId, $dateStr, $setting),
                        'clock_in_time' => $clockIn,
                        'clock_out_time' => $clockOut,
                        'working_from' => $validated['working_from'] ?? 'office',
                        'work_from_type' => $validated['working_from'] ?? 'office',
                        'source' => 'bulk',
                        'late' => $late,
                        'half_day' => $halfDay,
                        'overwrite_attendance' => $overwrite,
                        'clock_in_ip' => $request->ip(),
                    ]);
                    $this->logAudit($attendance, 'bulk_marked', $request->user()?->id, null, null, $attendance->toArray());
                    $created++;
                }
            }
        });

        $label = $markAs === 'leave' ? 'leave' : 'attendance';

        return back()->with('success', "Bulk {$label} marked for {$created} entries.");
    }

    public function export(Request $request): StreamedResponse
    {
        $now = Carbon::now();
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        $departmentId = $request->query('department_id') ? (int) $request->query('department_id') : null;
        $designationId = $request->query('designation_id') ? (int) $request->query('designation_id') : null;
        $employeeId = $request->query('employee_id') ? (int) $request->query('employee_id') : null;

        $startOfMonth = Carbon::createFromDate($year, $month, 1)->startOfDay();
        $endOfMonth = $startOfMonth->copy()->endOfMonth()->endOfDay();

        $query = Attendance::query()
            ->with(['user:id,name', 'shift:id,name'])
            ->whereBetween('clock_in_time', [$startOfMonth, $endOfMonth])
            ->orderBy('clock_in_time');

        $actor = $request->user();
        $attScope = \App\Modules\Core\Models\PermissionScope::permission($actor, 'view_attendance');
        $this->applyAttendanceViewScope($query, $attScope, $actor);

        if ($departmentId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
        }
        if ($designationId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('designation_id', $designationId));
        }
        if ($employeeId) {
            $query->where('user_id', $employeeId);
        }

        $rows = $query->get();
        $filename = "attendance-{$year}-" . str_pad((string) $month, 2, '0', STR_PAD_LEFT) . '.csv';

        return response()->streamDownload(function () use ($rows) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Employee', 'Date', 'Clock In', 'Clock Out', 'Shift', 'Working From', 'Late', 'Half Day', 'Source']);
            foreach ($rows as $row) {
                fputcsv($handle, [
                    $row->user?->name ?? 'Unknown',
                    $row->clock_in_time?->format('Y-m-d') ?? '',
                    $row->clock_in_time?->format('H:i') ?? '',
                    $row->clock_out_time?->format('H:i') ?? '',
                    $row->shift?->name ?? 'Default',
                    $row->working_from ?: ($row->work_from_type ?: 'office'),
                    $row->late ? 'Yes' : 'No',
                    $row->half_day ? 'Yes' : 'No',
                    $row->source ?? 'web',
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
            fputcsv($handle, ['employee@example.com', Carbon::today()->format('Y-m-d'), '09:00', '18:00', 'office', 'no', 'no']);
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
        $setting = AttendanceSetting::first();

        DB::transaction(function () use ($handle, $header, $setting, $request, &$imported, &$skipped) {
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
                    $clockIn = Carbon::parse($dateStr . ' ' . $clockInStr);
                    $clockOutStr = trim((string) ($data['clock_out'] ?? ''));
                    $clockOut = $clockOutStr !== '' ? Carbon::parse($dateStr . ' ' . $clockOutStr) : null;
                    if ($clockOut && $clockOut->lessThanOrEqualTo($clockIn)) {
                        $skipped++;
                        continue;
                    }
                } catch (\Throwable) {
                    $skipped++;
                    continue;
                }

                $halfDay = in_array(strtolower(trim((string) ($data['half_day'] ?? 'no'))), ['yes', '1', 'true'], true);
                $late = $halfDay ? false : in_array(strtolower(trim((string) ($data['late'] ?? 'no'))), ['yes', '1', 'true'], true);

                $attendance = Attendance::create([
                    'user_id' => $user->id,
                    'shift_id' => $this->resolveShiftId($user->id, $clockIn->format('Y-m-d'), $setting),
                    'clock_in_time' => $clockIn,
                    'clock_out_time' => $clockOut,
                    'working_from' => trim((string) ($data['working_from'] ?? 'office')) ?: 'office',
                    'work_from_type' => trim((string) ($data['working_from'] ?? 'office')) ?: 'office',
                    'source' => 'import',
                    'late' => $late,
                    'half_day' => $halfDay,
                    'clock_in_ip' => $request->ip(),
                ]);

                $this->logAudit($attendance, 'imported', $request->user()?->id, null, null, $attendance->toArray());
                $imported++;
            }
        });

        fclose($handle);

        return back()->with('success', "Imported {$imported} attendance records ({$skipped} skipped).");
    }

    private function resolveOpenDays(?AttendanceSetting $setting): array
    {
        $raw = $setting?->office_open_days;
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return array_map('intval', $decoded);
            }
        } elseif (is_array($raw)) {
            return array_map('intval', $raw);
        }

        // Default Mon-Fri (1..5)
        return [1, 2, 3, 4, 5];
    }

    private function isDayOff(Carbon $date, ?ShiftSchedule $schedule, array $openDays): bool
    {
        if ($schedule && $schedule->shift) {
            $name = strtolower((string) $schedule->shift->name);
            if (str_contains($name, 'day off') || str_contains($name, 'off')) {
                return true;
            }

            return false;
        }

        // Carbon dayOfWeek: 0 (Sun) .. 6 (Sat)
        return !in_array($date->dayOfWeek, $openDays, true);
    }

    private function resolveShiftId(int $userId, string $dateStr, ?AttendanceSetting $setting): ?int
    {
        $schedule = ShiftSchedule::where('user_id', $userId)
            ->whereDate('date', $dateStr)
            ->first();

        return $schedule?->employee_shift_id ?? $setting?->default_shift_id;
    }

    private function applyAttendanceViewScope($query, string $scope, ?User $actor): void
    {
        if ($scope === 'none') {
            $query->whereRaw('1 = 0');
        } elseif ($scope === 'owned' && $actor) {
            $query->where('user_id', $actor->id);
        } elseif ($scope === 'added' && $actor) {
            $query->where('added_by', $actor->id);
        } elseif ($scope === 'both' && $actor) {
            $query->where(fn ($q) => $q->where('user_id', $actor->id)->orWhere('added_by', $actor->id));
        }
    }

    private function logAudit(
        Attendance $attendance,
        string $action,
        ?int $performedBy,
        ?string $reason,
        ?array $oldValues,
        ?array $newValues
    ): void {
        AttendanceAuditLog::create([
            'attendance_id' => $attendance->id,
            'user_id' => $attendance->user_id,
            'performed_by' => $performedBy,
            'action' => $action,
            'source' => $attendance->source ?? 'web',
            'reason' => $reason,
            'old_values' => $oldValues,
            'new_values' => $newValues,
        ]);
    }
}
