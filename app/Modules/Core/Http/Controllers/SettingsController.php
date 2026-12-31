<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class SettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canAtt = $isSuper || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';
        $canLeave = $isSuper || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';

        if (!$canAtt && !$canLeave) {
            abort(403, 'You do not have permission to access system settings.');
        }

        $defaultTab = $canLeave && !$canAtt ? 'leave_types' : 'attendance';
        $tab = (string) $request->query('tab', $defaultTab);
        if (!in_array($tab, ['attendance', 'leaves', 'leave_types'], true)) {
            $tab = $defaultTab;
        }

        $attendanceSetting = AttendanceSetting::first();
        $openDays = [1, 2, 3, 4, 5];
        if ($attendanceSetting && $attendanceSetting->office_open_days) {
            $decoded = is_string($attendanceSetting->office_open_days)
                ? json_decode($attendanceSetting->office_open_days, true)
                : $attendanceSetting->office_open_days;
            if (is_array($decoded)) {
                $openDays = array_map('intval', $decoded);
            }
        }

        $leaveSetting = LeaveSetting::first();

        $departments = Department::orderBy('name')->get(['id', 'name']);
        $designations = Designation::orderBy('name')->get(['id', 'name']);
        $roles = Role::where('name', '!=', 'client')->orderBy('id')->get(['id', 'name', 'display_name']);

        $customCountsByType = DB::table('employee_leave_quotas')
            ->join('leave_types', 'leave_types.id', '=', 'employee_leave_quotas.leave_type_id')
            ->whereRaw('ABS(employee_leave_quotas.allocated_days - leave_types.annual_quota) > 0.001')
            ->selectRaw('employee_leave_quotas.leave_type_id, COUNT(*) as custom_count')
            ->groupBy('employee_leave_quotas.leave_type_id')
            ->pluck('custom_count', 'leave_type_id');

        $normalizeStrings = static fn ($val): array => is_array($val)
            ? array_values(array_map('strval', $val))
            : [];

        return Inertia::render('Core/Settings/Index', [
            'tab' => $tab,
            'attendanceSetting' => [
                'office_start_time' => $attendanceSetting?->office_start_time ?? '09:00',
                'office_end_time' => $attendanceSetting?->office_end_time ?? '18:00',
                'halfday_mark_time' => $attendanceSetting?->halfday_mark_time ?? '13:30',
                'late_mark_duration' => (int) ($attendanceSetting?->late_mark_duration ?? 15),
                'clockin_in_day' => (int) ($attendanceSetting?->clockin_in_day ?? 1),
                'employee_clock_in_out' => (bool) ($attendanceSetting?->employee_clock_in_out ?? true),
                'show_clock_in_button' => (bool) ($attendanceSetting?->show_clock_in_button ?? true),
                'default_shift_id' => $attendanceSetting?->default_shift_id,
                'office_open_days' => $openDays,
            ],
            'leaveSetting' => [
                'leaves_start_from' => $leaveSetting?->leaves_start_from ?? 'year_start',
                'year_starts_from' => (int) ($leaveSetting?->year_starts_from ?? 7),
                'manager_permission' => $leaveSetting?->manager_permission ?? 'approved',
            ],
            'leaveTypes' => LeaveType::orderBy('id')->get()->map(fn (LeaveType $lt) => [
                'id' => $lt->id,
                'name' => $lt->name,
                'badge_code' => $lt->badge_code ?? '',
                'color' => $lt->color ?? '#2563eb',
                'annual_quota' => (int) ($lt->annual_quota ?? 0),
                'no_of_leaves' => (int) ($lt->annual_quota ?? 0),
                'monthly_limit' => (int) ($lt->monthly_limit ?? 0),
                'paid' => (bool) ($lt->paid ?? true),
                'show_in_report_grid' => (bool) ($lt->show_in_report_grid ?? true),
                'show_in_report_csv' => (bool) ($lt->show_in_report_csv ?? true),
                'show_counter_on_create' => (bool) ($lt->show_counter_on_create ?? true),
                'effective_after' => $lt->effective_after !== null ? (int) $lt->effective_after : null,
                'effective_type' => $lt->effective_type ?: 'days',
                'unused_leave' => $lt->unused_leave ?: 'carry forward',
                'encashed' => (bool) ($lt->encashed ?? false),
                'allowed_probation' => (bool) ($lt->allowed_probation ?? true),
                'allowed_notice' => (bool) ($lt->allowed_notice ?? true),
                'gender' => $normalizeStrings($lt->gender),
                'marital_status' => $normalizeStrings($lt->marital_status),
                'department' => $normalizeStrings($lt->department),
                'designation' => $normalizeStrings($lt->designation),
                'role' => $normalizeStrings($lt->role),
                'custom_overrides_count' => (int) ($customCountsByType[$lt->id] ?? 0),
            ])->values()->all(),
            'shifts' => Shift::orderBy('name')->get(['id', 'name', 'office_start_time', 'office_end_time']),
            'departments' => $departments,
            'designations' => $designations,
            'roles' => $roles,
            'can' => [
                'manage_attendance' => $canAtt,
                'manage_leaves' => $canLeave,
            ],
        ]);
    }

    public function updateAttendance(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_attendance_setting') !== 'all') {
            abort(403);
        }

        $validated = $request->validate([
            'office_start_time' => ['required', 'string', 'max:10'],
            'office_end_time' => ['required', 'string', 'max:10'],
            'halfday_mark_time' => ['nullable', 'string', 'max:10'],
            'late_mark_duration' => ['required', 'integer', 'min:0', 'max:180'],
            'clockin_in_day' => ['required', 'integer', 'min:1', 'max:10'],
            'employee_clock_in_out' => ['boolean'],
            'show_clock_in_button' => ['boolean'],
            'default_shift_id' => ['nullable', 'integer', 'exists:employee_shifts,id'],
            'office_open_days' => ['required', 'array', 'min:1'],
            'office_open_days.*' => ['integer', 'min:0', 'max:6'],
        ]);

        $setting = AttendanceSetting::firstOrNew([]);
        $setting->fill([
            'office_start_time' => $validated['office_start_time'],
            'office_end_time' => $validated['office_end_time'],
            'halfday_mark_time' => $validated['halfday_mark_time'] ?? null,
            'late_mark_duration' => $validated['late_mark_duration'],
            'clockin_in_day' => $validated['clockin_in_day'],
            'employee_clock_in_out' => (bool) ($validated['employee_clock_in_out'] ?? false),
            'show_clock_in_button' => (bool) ($validated['show_clock_in_button'] ?? false),
            'default_shift_id' => $validated['default_shift_id'] ?? null,
            'office_open_days' => json_encode(array_values(array_unique(array_map('intval', $validated['office_open_days'])))),
        ]);
        $setting->save();

        return back()->with('success', 'Attendance settings updated.');
    }

    public function updateLeaves(Request $request): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $validated = $request->validate([
            'leaves_start_from' => ['required', 'in:joining_date,year_start'],
            'year_starts_from' => ['required', 'integer', 'min:1', 'max:12'],
            'manager_permission' => ['required', 'in:pre-approve,approved,cannot-approve'],
        ]);

        $setting = LeaveSetting::firstOrNew([]);
        $setting->fill($validated);
        $setting->save();

        return back()->with('success', 'Leave general settings updated.');
    }

    public function storeLeaveType(Request $request): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $payload = $this->validateLeaveTypePayload($request);

        $leaveType = LeaveType::create($payload);

        // Seed individual employee leave quotas for all active employees (matching Pms-badarexpo)
        $employeeIds = User::where('is_employee', true)->pluck('id')->all();
        foreach ($employeeIds as $userId) {
            EmployeeLeaveQuota::updateOrCreate(
                [
                    'user_id' => $userId,
                    'leave_type_id' => $leaveType->id,
                ],
                [
                    'allocated_days' => (float) $leaveType->annual_quota,
                ]
            );
        }

        return back()->with('success', "Leave type '{$leaveType->name}' created and assigned to " . count($employeeIds) . ' employees.');
    }

    public function updateLeaveType(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $previousQuota = (float) $leaveType->annual_quota;
        $payload = $this->validateLeaveTypePayload($request);
        $syncMode = (string) $request->input('quota_sync_mode', 'preserve_custom'); // preserve_custom | overwrite_all | none

        $leaveType->update($payload);
        $newQuota = (float) $leaveType->annual_quota;

        $employeeIds = User::where('is_employee', true)->pluck('id')->all();
        $existingQuotas = EmployeeLeaveQuota::where('leave_type_id', $leaveType->id)->get()->keyBy('user_id');

        foreach ($employeeIds as $userId) {
            $existing = $existingQuotas->get($userId);
            if (!$existing) {
                EmployeeLeaveQuota::create([
                    'user_id' => $userId,
                    'leave_type_id' => $leaveType->id,
                    'allocated_days' => $newQuota,
                ]);
                continue;
            }

            if ($syncMode === 'overwrite_all') {
                $existing->update(['allocated_days' => $newQuota]);
            } elseif ($syncMode === 'preserve_custom' && abs((float) $existing->allocated_days - $previousQuota) < 0.001) {
                $existing->update(['allocated_days' => $newQuota]);
            }
        }

        return back()->with('success', "Leave type '{$leaveType->name}' updated.");
    }

    public function syncLeaveQuotas(Request $request): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $mode = (string) $request->input('mode', 'overwrite_all'); // overwrite_all | preserve_custom
        $leaveTypes = LeaveType::all();
        $employeeIds = User::where('is_employee', true)->pluck('id')->all();
        $updated = 0;

        DB::transaction(function () use ($leaveTypes, $employeeIds, $mode, &$updated) {
            foreach ($leaveTypes as $lt) {
                $existingByUser = EmployeeLeaveQuota::where('leave_type_id', $lt->id)->get()->keyBy('user_id');
                foreach ($employeeIds as $userId) {
                    $existing = $existingByUser->get($userId);
                    if (!$existing) {
                        EmployeeLeaveQuota::create([
                            'user_id' => $userId,
                            'leave_type_id' => $lt->id,
                            'allocated_days' => (float) $lt->annual_quota,
                        ]);
                        $updated++;
                    } elseif ($mode === 'overwrite_all') {
                        $existing->update(['allocated_days' => (float) $lt->annual_quota]);
                        $updated++;
                    }
                }
            }
        });

        $label = $mode === 'overwrite_all'
            ? 'Synced and reset all employee leave quotas to global Leave Type defaults'
            : 'Backfilled missing employee leave quotas while preserving individual custom overrides';

        return back()->with('success', "{$label} (" . count($employeeIds) . ' employees).');
    }

    public function destroyLeaveType(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        EmployeeLeaveQuota::where('leave_type_id', $leaveType->id)->delete();
        $leaveType->delete();

        return back()->with('success', 'Leave type deleted.');
    }

    private function authorizeLeaveSettings(Request $request): void
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_leave_setting') !== 'all') {
            abort(403, 'You do not have permission to manage leave settings.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateLeaveTypePayload(Request $request): array
    {
        if (!$request->has('annual_quota') && $request->has('no_of_leaves')) {
            $request->merge(['annual_quota' => $request->input('no_of_leaves')]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'badge_code' => ['nullable', 'string', 'max:20'],
            'color' => ['required', 'string', 'max:20'],
            'annual_quota' => ['required', 'integer', 'min:0', 'max:365'],
            'monthly_limit' => ['required', 'integer', 'min:0', 'max:31'],
            'paid' => ['boolean'],
            'show_in_report_grid' => ['boolean'],
            'show_in_report_csv' => ['boolean'],
            'show_counter_on_create' => ['boolean'],
            'effective_after' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'effective_type' => ['nullable', 'in:days,months'],
            'unused_leave' => ['nullable', 'in:carry forward,lapse,paid'],
            'encashed' => ['boolean'],
            'allowed_probation' => ['boolean'],
            'allowed_notice' => ['boolean'],
            'gender' => ['nullable', 'array'],
            'gender.*' => ['string', 'in:male,female,others'],
            'marital_status' => ['nullable', 'array'],
            'marital_status.*' => ['string', 'in:married,unmarried'],
            'department' => ['nullable', 'array'],
            'department.*' => ['numeric'],
            'designation' => ['nullable', 'array'],
            'designation.*' => ['numeric'],
            'role' => ['nullable', 'array'],
            'role.*' => ['numeric'],
        ]);

        $toStrArrayOrNull = static function (?array $arr): ?array {
            if ($arr === null || count($arr) === 0) {
                return null;
            }
            return array_values(array_unique(array_map('strval', $arr)));
        };

        return [
            'name' => trim($validated['name']),
            'badge_code' => isset($validated['badge_code']) && trim((string) $validated['badge_code']) !== ''
                ? strtoupper(trim((string) $validated['badge_code']))
                : null,
            'color' => $validated['color'],
            'annual_quota' => (int) $validated['annual_quota'],
            'monthly_limit' => (int) $validated['monthly_limit'],
            'paid' => (bool) ($validated['paid'] ?? true),
            'show_in_report_grid' => (bool) ($validated['show_in_report_grid'] ?? true),
            'show_in_report_csv' => (bool) ($validated['show_in_report_csv'] ?? true),
            'show_counter_on_create' => (bool) ($validated['show_counter_on_create'] ?? true),
            'effective_after' => $validated['effective_after'] ?? null,
            'effective_type' => $validated['effective_type'] ?? 'days',
            'unused_leave' => $validated['unused_leave'] ?? 'carry forward',
            'encashed' => (bool) ($validated['encashed'] ?? false),
            'allowed_probation' => (bool) ($validated['allowed_probation'] ?? true),
            'allowed_notice' => (bool) ($validated['allowed_notice'] ?? true),
            'gender' => $toStrArrayOrNull($validated['gender'] ?? null),
            'marital_status' => $toStrArrayOrNull($validated['marital_status'] ?? null),
            'department' => $toStrArrayOrNull($validated['department'] ?? null),
            'designation' => $toStrArrayOrNull($validated['designation'] ?? null),
            'role' => $toStrArrayOrNull($validated['role'] ?? null),
        ];
    }
}
