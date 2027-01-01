<?php

namespace App\Modules\HR\Shifts\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\EmployeeShiftChangeRequest;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use App\Modules\HR\Shifts\Services\ShiftRosterService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShiftController extends Controller
{
    public function __construct(private readonly ShiftRosterService $rosterService) {}

    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canManage = $isSuper || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $canViewRoster = $canManage || PermissionScope::permission($actor, 'view_shift_roster') !== 'none';

        if (!$canManage && !$canViewRoster) {
            abort(403, 'You do not have permission to view shifts.');
        }

        $tab = (string) $request->query('tab', $canViewRoster ? 'roster' : 'shifts');
        if (!in_array($tab, ['shifts', 'roster', 'change_requests'], true)) {
            $tab = 'shifts';
        }

        $now = Carbon::now('Asia/Karachi');
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        $month = ($month >= 1 && $month <= 12) ? $month : $now->month;
        $year = ($year >= 2000 && $year <= 2100) ? $year : $now->year;

        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $employeeId = is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $search = trim((string) $request->query('search', ''));

        $setting = AttendanceSetting::first();
        $defaultShiftId = $setting?->default_shift_id;

        $shifts = Shift::orderBy('id')->get()->map(fn (Shift $s) => [
            'id' => $s->id,
            'name' => $s->name,
            'short_code' => $s->short_code ?? '',
            'color' => $s->color ?: '#2563eb',
            'office_start_time' => substr((string) $s->office_start_time, 0, 5),
            'office_end_time' => substr((string) $s->office_end_time, 0, 5),
            'halfday_mark_time' => $s->halfday_mark_time ? substr((string) $s->halfday_mark_time, 0, 5) : '',
            'late_mark_duration' => (int) ($s->late_mark_duration ?? 0),
            'clockin_in_day' => (int) ($s->clockin_in_day ?? 1),
            'early_clock_in' => $s->early_clock_in !== null ? (int) $s->early_clock_in : null,
            'office_open_days' => is_array($s->office_open_days) ? array_values(array_map('intval', $s->office_open_days)) : [1, 2, 3, 4, 5],
            'is_default' => (int) $defaultShiftId === (int) $s->id,
            'is_day_off' => str_contains(strtolower($s->name), 'day off'),
        ]);

        $roster = $this->rosterService->buildMonthlyRoster($actor, $year, $month, $departmentId, $employeeId, $search);

        $employeesOptions = Employee::with(['user:id,name,email,image,status', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'))
            ->orderBy('id')
            ->get()
            ->map(fn (Employee $e) => [
                'id' => $e->user_id,
                'name' => $e->user?->name ?? 'Employee',
                'code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                'designation' => $e->designation?->name ?? '',
            ]);

        $managedIds = PermissionScope::managedUserIds($actor);
        $crQuery = EmployeeShiftChangeRequest::with([
            'user:id,name,email,image',
            'currentShift:id,name,short_code,color',
            'requestedShift:id,name,short_code,color',
            'reviewer:id,name',
        ])->orderByDesc('id');

        if (!$canManage && $actor) {
            $crQuery->where(function ($q) use ($actor, $managedIds) {
                $q->where('user_id', $actor->id);
                if (!empty($managedIds)) {
                    $q->orWhereIn('user_id', $managedIds);
                }
            });
        }

        $shiftChangeRequests = $crQuery->limit(100)->get()->map(fn (EmployeeShiftChangeRequest $cr) => [
            'id' => $cr->id,
            'user_id' => $cr->user_id,
            'employee_name' => $cr->user?->name ?? 'Employee',
            'employee_image_url' => $cr->user?->image_url,
            'date' => $cr->date?->format('Y-m-d') ?? '',
            'date_label' => $cr->date?->format('d M Y') ?? '—',
            'current_shift' => $cr->currentShift?->name ?? 'Default',
            'requested_shift_id' => $cr->requested_shift_id,
            'requested_shift' => $cr->requestedShift?->name ?? '—',
            'requested_shift_color' => $cr->requestedShift?->color ?? '#2563eb',
            'reason' => $cr->reason ?? '',
            'status' => $cr->status,
            'reviewer_name' => $cr->reviewer?->name ?? null,
            'can_review' => $cr->status === 'waiting' && ($canManage || in_array((int) $cr->user_id, $managedIds, true)),
            'can_delete' => $canManage || ($actor && (int) $cr->user_id === (int) $actor->id && $cr->status === 'waiting'),
        ]);

        return Inertia::render('HR/Shifts/Index', [
            'tab' => $tab,
            'month' => $month,
            'year' => $year,
            'shifts' => $shifts,
            'roster' => $roster,
            'shiftChangeRequests' => $shiftChangeRequests,
            'allowShiftChange' => (bool) ($setting?->allow_shift_change ?? true),
            'weekStartFrom' => (string) ($setting?->week_start_from ?? '1'),
            'attendanceSetting' => $setting ? [
                'office_start_time' => substr((string) $setting->office_start_time, 0, 5),
                'office_end_time' => substr((string) $setting->office_end_time, 0, 5),
                'late_mark_duration' => (int) $setting->late_mark_duration,
                'late_mark_count_deduction' => (int) $setting->late_mark_count_deduction,
                'half_day_count_deduction' => (int) $setting->half_day_count_deduction,
                'default_shift_id' => $setting->default_shift_id,
            ] : null,
            'filters' => [
                'department_id' => $departmentId,
                'employee_id' => $employeeId,
                'search' => $search,
            ],
            'options' => fn () => [
                'departments' => Department::orderBy('name')->get(['id', 'name']),
                'employees' => $employeesOptions,
            ],
            'can' => [
                'manage' => $canManage,
                'view_roster' => $canViewRoster,
                'manage_settings' => $isSuper || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);
        $validated = $this->validateShift($request);

        $shift = Shift::create($validated);
        if ($request->boolean('set_as_default')) {
            $this->applyDefaultShift($shift);
        }

        return back()->with('success', 'Shift created successfully.');
    }

    public function update(Request $request, Shift $shift): RedirectResponse
    {
        $this->authorizeManage($request);
        $validated = $this->validateShift($request);

        $shift->update($validated);
        if ($request->boolean('set_as_default')) {
            $this->applyDefaultShift($shift);
        }

        return back()->with('success', 'Shift updated successfully.');
    }

    public function setDefault(Request $request, Shift $shift): RedirectResponse
    {
        $this->authorizeManage($request);

        if (str_contains(strtolower($shift->name), 'day off')) {
            return back()->withErrors(['shift' => 'Day Off cannot be set as the company default working shift.']);
        }

        $this->applyDefaultShift($shift);

        return back()->with('success', "'{$shift->name}' is now the default employee shift.");
    }

    public function destroy(Request $request, Shift $shift): RedirectResponse
    {
        $this->authorizeManage($request);

        $setting = AttendanceSetting::first();
        if ($setting && (int) $setting->default_shift_id === (int) $shift->id) {
            return back()->withErrors(['delete' => 'Cannot delete the active default company shift. Set another default shift first.']);
        }
        if (str_contains(strtolower($shift->name), 'day off')) {
            return back()->withErrors(['delete' => 'The system Day Off shift cannot be deleted.']);
        }
        if (ShiftSchedule::where('shift_id', $shift->id)->exists() || Attendance::where('shift_id', $shift->id)->exists()) {
            return back()->withErrors(['delete' => 'Cannot delete a shift that is assigned to historical attendance or shift schedules.']);
        }

        $shift->delete();

        return back()->with('success', 'Shift deleted.');
    }

    private function authorizeManage(Request $request): void
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_employee_shifts') !== 'all') {
            abort(403, 'You do not have permission to manage employee shifts.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateShift(Request $request): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'short_code' => ['nullable', 'string', 'max:10'],
            'color' => ['nullable', 'string', 'max:20'],
            'office_start_time' => ['required', 'string', 'max:10'],
            'office_end_time' => ['required', 'string', 'max:10'],
            'halfday_mark_time' => ['nullable', 'string', 'max:10'],
            'late_mark_duration' => ['required', 'integer', 'min:0', 'max:240'],
            'clockin_in_day' => ['nullable', 'integer', 'min:1', 'max:10'],
            'early_clock_in' => ['nullable', 'integer', 'min:0', 'max:360'],
            'office_open_days' => ['nullable', 'array'],
            'office_open_days.*' => ['integer', 'min:0', 'max:7'],
        ]);

        return [
            'name' => trim($validated['name']),
            'short_code' => !empty($validated['short_code']) ? strtoupper(trim($validated['short_code'])) : strtoupper(substr(trim($validated['name']), 0, 2)),
            'color' => $validated['color'] ?? '#2563eb',
            'office_start_time' => $validated['office_start_time'],
            'office_end_time' => $validated['office_end_time'],
            'halfday_mark_time' => !empty($validated['halfday_mark_time']) ? $validated['halfday_mark_time'] : null,
            'late_mark_duration' => (int) $validated['late_mark_duration'],
            'clockin_in_day' => (int) ($validated['clockin_in_day'] ?? 1),
            'early_clock_in' => isset($validated['early_clock_in']) && $validated['early_clock_in'] !== '' ? (int) $validated['early_clock_in'] : null,
            'office_open_days' => !empty($validated['office_open_days'])
                ? array_values(array_unique(array_map('intval', $validated['office_open_days'])))
                : [1, 2, 3, 4, 5, 6],
        ];
    }

    private function applyDefaultShift(Shift $shift): void
    {
        $setting = AttendanceSetting::firstOrNew([]);
        $setting->default_shift_id = $shift->id;
        $setting->office_start_time = $shift->office_start_time;
        $setting->office_end_time = $shift->office_end_time;
        $setting->halfday_mark_time = $shift->halfday_mark_time;
        $setting->late_mark_duration = $shift->late_mark_duration;
        if (!empty($shift->office_open_days)) {
            $setting->office_open_days = $shift->office_open_days;
        }
        $setting->save();
    }
}
