<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Http\Requests\StoreAttendanceRequest;
use App\Modules\HR\Attendance\Http\Requests\UpdateAttendanceRequest;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceAuditLog;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Attendance\Services\AttendanceSummaryService;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public const COMPANY_TIMEZONE = AttendancePolicyService::COMPANY_TIMEZONE;

    public function __construct(
        private readonly AttendancePolicyService $policy,
        private readonly AttendanceSummaryService $summary
    ) {}

    public function index(Request $request): Response
    {
        $view = (string) $request->query('view', 'summary');
        if (!in_array($view, ['summary', 'by_member', 'by_hour', 'list', 'by_map_location', 'today', 'audit_logs'], true)) {
            $view = 'summary';
        }

        $tz = self::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $month = (int) $request->query('month', $nowLocal->month);
        $year = (int) $request->query('year', $nowLocal->year);
        $month = ($month >= 1 && $month <= 12) ? $month : $nowLocal->month;
        $year = ($year >= 2000 && $year <= 2100) ? $year : $nowLocal->year;

        $search = trim((string) $request->query('search', ''));
        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $designationId = is_numeric($request->query('designation_id')) ? (int) $request->query('designation_id') : null;
        $employeeId = is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $flag = in_array((string) $request->query('flag', 'all'), ['all', 'late', 'half_day'], true) ? (string) $request->query('flag', 'all') : 'all';
        $sourceFilter = in_array((string) $request->query('source', 'all'), ['all', 'biometric', 'manual_admin', 'employee_self', 'import', 'bulk'], true) ? (string) $request->query('source', 'all') : 'all';
        $actionFilter = in_array((string) $request->query('action_type', 'all'), ['all', 'created', 'updated', 'deleted', 'bulk_marked', 'imported'], true) ? (string) $request->query('action_type', 'all') : 'all';
        $reportingTeam = in_array((string) $request->query('reporting_team', '0'), ['1', 'true', 'yes'], true);
        $date = trim((string) $request->query('date', ''));
        $perPage = in_array((int) $request->query('per_page', 15), [10, 15, 25, 50, 100], true) ? (int) $request->query('per_page', 15) : 15;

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

        $managedUserIds = PermissionScope::managedUserIds($actor);
        $managedLookup = array_flip($managedUserIds);
        $reportingTeamCount = !empty($managedUserIds) ? User::whereIn('id', $managedUserIds)->where('status', 'active')->count() : 0;

        $employeesQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'department:id,name', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));
        $this->policy->applyEmployeeVisibilityScope($employeesQuery, $attScope, $actor, $managedUserIds);

        if ($reportingTeam && $actor) {
            $employeesQuery->where('reporting_manager_id', $actor->id);
        }
        if ($search !== '') {
            $employeesQuery->where(fn ($q) => $q->where('employee_code', 'like', "%{$search}%")->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")));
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
        $setting = AttendanceSetting::with('defaultShift')->first();

        $grid = $this->summary->buildMonthlyAndTodayPayload(
            $employees, $year, $month, $view, $employeeId, $flag, $attScope, $actor, $managedUserIds, $setting
        );

        // Paginated List View
        $recordsQuery = Attendance::query()
            ->with([
                'user:id,name,email,image',
                'user.employee:id,user_id,employee_code,department_id,designation_id,reporting_manager_id',
                'user.employee.department:id,name',
                'user.employee.designation:id,name',
                'shift:id,name,short_code,color',
            ])
            ->whereBetween('clock_in_time', [$grid['startOfMonthUtc'], $grid['endOfMonthUtc']])
            ->orderByDesc('clock_in_time');

        $this->policy->applyAttendanceViewScope($recordsQuery, $attScope, $actor, $managedUserIds);
        if ($reportingTeam && $actor) {
            $recordsQuery->whereHas('user.employee', fn ($e) => $e->where('reporting_manager_id', $actor->id));
        }
        if ($search !== '') {
            $recordsQuery->where(fn ($q) => $q->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"))
                ->orWhereHas('user.employee', fn ($e) => $e->where('employee_code', 'like', "%{$search}%"))
                ->orWhere('clock_in_ip', 'like', "%{$search}%"));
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
            $recordsQuery->whereBetween('clock_in_time', [
                Carbon::parse($date, $tz)->startOfDay()->setTimezone('UTC'),
                Carbon::parse($date, $tz)->endOfDay()->setTimezone('UTC'),
            ]);
        }

        $records = $recordsQuery->paginate($perPage)->withQueryString()->through(function (Attendance $att) use ($tz, $actor, $isSuper, $editScope, $deleteScope, $managedLookup) {
            $inLocal = $att->clock_in_time?->copy()->setTimezone($tz);
            $outLocal = $att->clock_out_time?->copy()->setTimezone($tz);
            $mins = ($inLocal && $outLocal && $outLocal->greaterThan($inLocal)) ? $inLocal->diffInMinutes($outLocal) : 0;
            $isBiometric = $this->policy->isBiometricRecord($att);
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
                'can_edit' => $isSuper || $this->policy->canMutateAttendance($editScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, true),
                'can_delete' => $isSuper || $this->policy->canMutateAttendance($deleteScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, false),
            ];
        });

        // Map Locations & Audit Logs (loaded on demand per view)
        $mapDate = $date !== '' ? $date : $grid['todayStr'];
        $mapLocations = $view === 'by_map_location'
            ? $this->buildMapLocations($mapDate, $tz, $attScope, $actor, $managedUserIds, $departmentId, $employeeId, $flag)
            : [];

        $auditLogs = $view === 'audit_logs'
            ? $this->buildAuditLogs($perPage, $tz, $employeeId, $departmentId, $designationId, $sourceFilter, $actionFilter, $search, $date)
            : null;

        $statsBase = Attendance::query();
        $this->policy->applyAttendanceViewScope($statsBase, $attScope, $actor, $managedUserIds);
        $latestClockIn = (clone $statsBase)->max('clock_in_time');

        $allEmployeesQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));
        $this->policy->applyEmployeeVisibilityScope($allEmployeesQuery, $attScope, $actor, $managedUserIds);

        return Inertia::render('HR/Attendance/Index', [
            'view' => $view,
            'month' => $month,
            'year' => $year,
            'daysInMonth' => $grid['daysInMonth'],
            'dayHeaders' => $grid['dayHeaders'],
            'summaryRows' => $grid['summaryRows'],
            'hourRows' => $grid['hourRows'],
            'byMemberData' => $grid['byMemberData'],
            'mapLocations' => $mapLocations,
            'mapDate' => $mapDate,
            'auditLogs' => $auditLogs,
            'records' => $records,
            'todayOverview' => $grid['todayOverview'],
            'todayDateFormatted' => $grid['todayDateFormatted'],
            'todayStats' => $grid['todayStats'],
            'selfClock' => $grid['selfClock'],
            'stats' => [
                'total' => (clone $statsBase)->count(),
                'late' => (clone $statsBase)->where('late', true)->count(),
                'half_day' => (clone $statsBase)->where('half_day', true)->count(),
                'biometric' => (clone $statsBase)->where('source', 'biometric')->count(),
                'month_present' => $grid['monthPunches']['present'],
                'month_late' => $grid['monthPunches']['late'],
                'month_half_day' => $grid['monthPunches']['half_day'],
                'latest_date' => $latestClockIn ? Carbon::parse($latestClockIn, 'UTC')->setTimezone($tz)->format('d M Y') : 'No records',
            ],
            'policyNotice' => $grid['policyNotice'],
            'qrCodeEnabled' => (bool) ($setting?->qr_code ?? false),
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
            'options' => fn () => [
                'employees' => $allEmployeesQuery->orderBy('id')->get()->map(fn (Employee $e) => [
                    'id' => $e->user_id,
                    'name' => $e->user?->name ?? ('Employee #' . $e->id),
                    'code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                    'designation' => $e->designation?->name ?? '',
                    'image_url' => $e->user?->image_url,
                    'initials' => $e->user?->initials ?? 'U',
                    'department_id' => $e->department_id,
                ])->values()->all(),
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

        if (!$isSuper && !PermissionScope::matchesRecord($attScope, $actor?->id, $targetUserId, $targetEmp?->added_by, $isDirectReport)) {
            abort(403);
        }

        $user = User::findOrFail($targetUserId);
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $entries = Attendance::query()
            ->with('shift:id,name,color,office_start_time,office_end_time')
            ->where('user_id', $user->id)
            ->whereBetween('clock_in_time', [
                Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC'),
                Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC'),
            ])
            ->orderBy('clock_in_time')
            ->get();

        $setting = AttendanceSetting::with('defaultShift')->first();
        $totalMinutes = $this->policy->calculateEntriesMinutes($entries->all(), $setting, $tz, Carbon::now($tz)->format('Y-m-d'));

        $formattedEntries = $entries->map(function (Attendance $att) use ($tz, $actor, $isSuper, $editScope, $deleteScope, $isDirectReport) {
            $inLocal = $att->clock_in_time?->copy()->setTimezone($tz);
            $outLocal = $att->clock_out_time?->copy()->setTimezone($tz);
            $mins = ($inLocal && $outLocal && $outLocal->greaterThan($inLocal)) ? $inLocal->diffInMinutes($outLocal) : 0;
            $isBio = $this->policy->isBiometricRecord($att);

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
                'can_edit' => $isSuper || $this->policy->canMutateAttendance($editScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, true),
                'can_delete' => $isSuper || $this->policy->canMutateAttendance($deleteScope, $actor?->id, $att->user_id, $att->added_by, $isDirectReport, false),
            ];
        })->values()->all();

        $logs = ($canViewLogs && $entries->isNotEmpty())
            ? AttendanceAuditLog::with('actor:id,name')->whereIn('attendance_id', $entries->pluck('id')->all())->orderByDesc('id')->limit(30)->get()
                ->map(fn (AttendanceAuditLog $log) => [
                    'id' => $log->id,
                    'action' => $log->action,
                    'source' => $log->source ?: 'system',
                    'device_sn' => $log->device_sn,
                    'ip_address' => $log->ip_address,
                    'performed_by' => $log->actor?->name ?? ($log->source === 'biometric' ? 'Biometric Machine' : 'System'),
                    'reason' => $log->reason ?? '—',
                    'changes' => $this->policy->formatChangedFields($log->changed_fields, $tz),
                    'created_at' => $log->created_at?->copy()->setTimezone($tz)->format('d M Y, h:i:s A') ?? '',
                ])->values()->all()
            : [];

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

    public function store(StoreAttendanceRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $actor = $request->user();
        $tz = self::COMPANY_TIMEZONE;
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $clockInLocal = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz);
        $clockOutLocal = !empty($validated['clock_out_time']) ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz) : null;

        if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $clockInUtc = $clockInLocal->copy()->setTimezone('UTC');
        $clockOutUtc = $clockOutLocal?->copy()->setTimezone('UTC');
        $dayStartUtc = Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC');
        $dayEndUtc = Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC');

        $overwrite = (bool) ($validated['overwrite_attendance'] ?? false);
        $setting = AttendanceSetting::with('defaultShift')->first();
        $shiftId = $validated['shift_id'] ?? $this->policy->resolveShiftId((int) $validated['user_id'], $dateStr, $setting);
        $shift = $shiftId ? Shift::find($shiftId) : $setting?->defaultShift;
        $maxClockIns = (int) ($shift?->clockin_in_day ?? $setting?->clockin_in_day ?? 1);

        $existing = Attendance::where('user_id', $validated['user_id'])->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->get();
        if (!$overwrite) {
            if ($maxClockIns > 0 && $existing->count() >= $maxClockIns) {
                return back()->withErrors(['date' => "Maximum clock-ins per day ({$maxClockIns}) reached. Enable overwrite to replace existing records."]);
            }
            if ($clockOutUtc) {
                foreach ($existing as $att) {
                    if ($att->clock_in_time && $att->clock_out_time && $clockInUtc->lt($att->clock_out_time) && $clockOutUtc->gt($att->clock_in_time)) {
                        return back()->withErrors(['clock_in_time' => 'Clock-in/out interval overlaps with an existing attendance record on this date.']);
                    }
                }
            }
        }

        [$late, $halfDay] = $this->policy->resolveLateAndHalfDayFlags(
            $clockInLocal, $shift, $setting, !empty($validated['auto_detect_flags']), (bool) ($validated['late'] ?? false), (bool) ($validated['half_day'] ?? false)
        );
        $workFromType = $validated['work_from_type'] ?? (in_array($validated['working_from'] ?? 'office', ['office', 'home', 'other'], true) ? ($validated['working_from'] ?? 'office') : 'other');
        $workingFrom = $validated['working_from'] ?? $workFromType;

        DB::transaction(function () use ($validated, $dateStr, $clockInUtc, $clockOutUtc, $dayStartUtc, $dayEndUtc, $overwrite, $shiftId, $shift, $halfDay, $late, $workFromType, $workingFrom, $request, $actor) {
            if ($overwrite) {
                foreach (Attendance::where('user_id', $validated['user_id'])->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->get() as $oldRow) {
                    $this->policy->logAudit($oldRow, 'deleted', $actor?->id, $request->ip(), 'Replaced via overwrite', $oldRow->toArray(), null, null);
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
            $this->policy->logAudit($attendance, 'created', $actor?->id, $request->ip(), 'Initial record creation', null, $attendance->toArray(), null);
        });

        return back()->with('success', 'Attendance marked successfully.');
    }

    public function update(UpdateAttendanceRequest $request, Attendance $attendance): RedirectResponse
    {
        $validated = $request->validated();
        $tz = self::COMPANY_TIMEZONE;
        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');
        $clockInLocal = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz);
        $clockOutLocal = !empty($validated['clock_out_time']) ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz) : null;

        if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
            return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
        }

        $clockOutUtc = $clockOutLocal?->copy()->setTimezone('UTC');
        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);
        $oldValues = $attendance->toArray();
        $workFromType = $validated['work_from_type']
            ?? (in_array($validated['working_from'] ?? '', ['office', 'home', 'other'], true) ? $validated['working_from'] : ($attendance->work_from_type ?: 'office'));

        $attendance->update([
            'shift_id' => array_key_exists('shift_id', $validated) ? ($validated['shift_id'] ?: $attendance->shift_id) : $attendance->shift_id,
            'clock_in_time' => $clockInLocal->copy()->setTimezone('UTC'),
            'clock_out_time' => $clockOutUtc,
            'working_from' => $validated['working_from'] ?? $attendance->working_from,
            'work_from_type' => $workFromType,
            'late' => $late,
            'half_day' => $halfDay,
            'edit_reason' => $validated['edit_reason'] ?? $attendance->edit_reason,
            'clock_out_ip' => $clockOutUtc ? ($attendance->clock_out_ip ?: $request->ip()) : null,
        ]);

        $freshValues = $attendance->fresh()->toArray();
        $this->policy->logAudit(
            $attendance,
            'updated',
            $request->user()?->id,
            $request->ip(),
            !empty($validated['edit_reason']) ? $validated['edit_reason'] : 'Manual adjustment by administrator',
            $oldValues,
            $freshValues,
            $this->policy->computeDiff($oldValues, $freshValues)
        );

        return back()->with('success', 'Attendance updated successfully.');
    }

    public function destroy(Request $request, Attendance $attendance): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_attendance');
        $isDirectReport = $actor && Employee::where('user_id', $attendance->user_id)->where('reporting_manager_id', $actor->id)->exists();

        if (!$isSuper && !$this->policy->canMutateAttendance($deleteScope, $actor?->id, $attendance->user_id, $attendance->added_by, $isDirectReport, false)) {
            abort(403, 'You do not have permission to delete this attendance record.');
        }

        $reason = trim((string) $request->input('reason', 'Attendance record deleted'));
        $this->policy->logAudit($attendance, 'deleted', $actor?->id, $request->ip(), $reason, $attendance->toArray(), null, null);
        $attendance->delete();

        return back()->with('success', 'Attendance record deleted.');
    }

    /**
     * @param  array<int, int>  $managedUserIds
     * @return array<int, array<string, mixed>>
     */
    private function buildMapLocations(
        string $mapDate,
        string $tz,
        string $attScope,
        ?User $actor,
        array $managedUserIds,
        ?int $departmentId,
        ?int $employeeId,
        string $flag
    ): array {
        $mapQuery = Attendance::query()
            ->with(['user:id,name,email,image', 'user.employee.department:id,name'])
            ->whereBetween('clock_in_time', [
                Carbon::parse($mapDate, $tz)->startOfDay()->setTimezone('UTC'),
                Carbon::parse($mapDate, $tz)->endOfDay()->setTimezone('UTC'),
            ])
            ->whereNotNull('latitude')
            ->whereNotNull('longitude');

        $this->policy->applyAttendanceViewScope($mapQuery, $attScope, $actor, $managedUserIds);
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

        return $mapQuery->orderByDesc('clock_in_time')->get()->map(fn (Attendance $att) => [
            'id' => $att->id,
            'user_id' => $att->user_id,
            'employee' => $att->user?->name ?? 'Unknown',
            'employee_image' => $att->user?->image_url,
            'employee_initials' => $att->user?->initials ?? 'U',
            'department' => $att->user?->employee?->department?->name ?? '-',
            'clock_in' => $att->clock_in_time?->copy()->setTimezone($tz)->format('h:i A') ?? '',
            'clock_out' => $att->clock_out_time?->copy()->setTimezone($tz)->format('h:i A') ?? '',
            'working_from' => $att->working_from ?: ($att->work_from_type ?: 'office'),
            'latitude' => (float) $att->latitude,
            'longitude' => (float) $att->longitude,
            'late' => (bool) $att->late,
            'half_day' => (bool) $att->half_day,
        ])->values()->all();
    }

    private function buildAuditLogs(
        int $perPage,
        string $tz,
        ?int $employeeId,
        ?int $departmentId,
        ?int $designationId,
        string $sourceFilter,
        string $actionFilter,
        string $search,
        string $date
    ) {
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
            $auditQuery->where(fn ($q) => $q->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"))
                ->orWhere('device_sn', 'like', "%{$search}%")
                ->orWhere('reason', 'like', "%{$search}%")
                ->orWhere('ip_address', 'like', "%{$search}%"));
        }
        if ($date !== '') {
            $auditQuery->whereBetween('created_at', [
                Carbon::parse($date, $tz)->startOfDay()->setTimezone('UTC'),
                Carbon::parse($date, $tz)->endOfDay()->setTimezone('UTC'),
            ]);
        }

        return $auditQuery->paginate($perPage)->withQueryString()->through(function (AttendanceAuditLog $log) use ($tz) {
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
                'changes' => $this->policy->formatChangedFields($log->changed_fields, $tz),
                'created_at' => $logTime?->format('d M Y, h:i A') ?? '',
            ];
        });
    }
}
