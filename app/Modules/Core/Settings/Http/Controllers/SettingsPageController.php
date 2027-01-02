<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Http\Requests\UpdateAttendanceSettingRequest;
use App\Modules\Core\Settings\Models\CompanyAddress;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\Core\Settings\Models\ModuleSetting;
use App\Modules\Core\Settings\Models\NotificationSetting;
use App\Modules\Core\Settings\Models\SmtpSetting;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class SettingsPageController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canAtt = $isSuper || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';
        $canLeave = $isSuper || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';

        $canCompany = $isSuper || PermissionScope::permission($actor, 'manage_company_setting') === 'all';

        if (!$canAtt && !$canLeave && !$canCompany) {
            abort(403, 'You do not have permission to access system settings.');
        }

        $defaultTab = $canLeave && !$canAtt ? 'leave_types' : 'attendance';
        $tab = (string) $request->query('tab', $defaultTab);
        if (!in_array($tab, ['attendance', 'leaves', 'leave_types', 'business_addresses', 'company', 'profile', 'modules', 'smtp', 'notifications'], true)) {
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

        $ipList = [];
        if ($attendanceSetting && !empty($attendanceSetting->ip_address)) {
            $rawIps = is_string($attendanceSetting->ip_address)
                ? json_decode($attendanceSetting->ip_address, true)
                : $attendanceSetting->ip_address;
            if (is_array($rawIps)) {
                $ipList = array_values(array_filter(array_map(static fn ($v) => is_string($v) ? trim($v) : '', $rawIps)));
            }
        }

        $leaveSetting = LeaveSetting::first();
        $customCountsByType = DB::table('employee_leave_quotas')
            ->join('leave_types', 'leave_types.id', '=', 'employee_leave_quotas.leave_type_id')
            ->whereRaw('ABS(employee_leave_quotas.allocated_days - leave_types.annual_quota) > 0.001')
            ->selectRaw('employee_leave_quotas.leave_type_id, COUNT(*) as custom_count')
            ->groupBy('employee_leave_quotas.leave_type_id')
            ->pluck('custom_count', 'leave_type_id');

        $normalizeStrings = static fn ($val): array => is_array($val) ? array_values(array_map('strval', $val)) : [];

        return Inertia::render('Core/Settings/Index', [
            'tab' => $tab,
            'attendanceSetting' => [
                'office_start_time' => substr((string) ($attendanceSetting?->office_start_time ?? '09:00'), 0, 5),
                'office_end_time' => substr((string) ($attendanceSetting?->office_end_time ?? '17:30'), 0, 5),
                'halfday_mark_time' => $attendanceSetting?->halfday_mark_time ? substr((string) $attendanceSetting->halfday_mark_time, 0, 5) : '',
                'late_mark_duration' => (int) ($attendanceSetting?->late_mark_duration ?? 20),
                'late_mark_count_deduction' => (int) ($attendanceSetting?->late_mark_count_deduction ?? 3),
                'half_day_count_deduction' => (int) ($attendanceSetting?->half_day_count_deduction ?? 2),
                'clockin_in_day' => (int) ($attendanceSetting?->clockin_in_day ?? 1),
                'employee_clock_in_out' => (bool) ($attendanceSetting?->employee_clock_in_out ?? false),
                'show_clock_in_button' => (bool) ($attendanceSetting?->show_clock_in_button ?? false),
                'qr_code' => (bool) ($attendanceSetting?->qr_code ?? false),
                'auto_clock_in' => (bool) ($attendanceSetting?->auto_clock_in ?? false),
                'auto_clock_in_location' => $attendanceSetting?->auto_clock_in_location ?? 'office',
                'save_current_location' => (bool) ($attendanceSetting?->save_current_location ?? false),
                'ip_check' => (bool) ($attendanceSetting?->ip_check ?? false),
                'ip_address' => $ipList,
                'radius_check' => (bool) ($attendanceSetting?->radius_check ?? false),
                'radius' => $attendanceSetting?->radius !== null ? (int) $attendanceSetting->radius : 100,
                'week_start_from' => (string) ($attendanceSetting?->week_start_from ?? '1'),
                'allow_shift_change' => (bool) ($attendanceSetting?->allow_shift_change ?? false),
                'alert_after_status' => (bool) ($attendanceSetting?->alert_after_status ?? true),
                'alert_after' => (int) ($attendanceSetting?->alert_after ?? 60),
                'monthly_report' => (bool) ($attendanceSetting?->monthly_report ?? true),
                'monthly_report_roles' => $attendanceSetting?->monthly_report_roles ?? ['admin', 'human-resource'],
                'selected_report_employees' => $attendanceSetting?->selected_report_employees ?? [],
                'default_shift_id' => $attendanceSetting?->default_shift_id,
                'office_open_days' => $openDays,
            ],
            'reportEmployees' => fn () => \App\Models\User::where('status', 'active')
                ->where('is_employee', true)
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'image']),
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
            'businessAddresses' => CompanyAddress::orderByDesc('is_default')->orderBy('id')->get(),
            'companySetting' => CompanySetting::firstOrNew([], [
                'company_name' => 'Badar Expo Solutions',
                'timezone' => 'Asia/Karachi',
                'date_format' => 'd-m-Y',
                'time_format' => 'h:i a',
                'currency_code' => 'PKR',
                'currency_symbol' => 'Rs.',
            ]),
            'moduleSettings' => collect(['admin', 'employee', 'client'])->mapWithKeys(function (string $roleType) {
                $rows = ModuleSetting::where('type', $roleType)->get()->keyBy('module_name');
                return [
                    $roleType => collect(ModuleSetting::defaultModules())->map(function (string $label, string $key) use ($rows, $roleType) {
                        $row = $rows->get($key);
                        return [
                            'module_name' => $key,
                            'display_name' => $row?->display_name ?? $label,
                            'type' => $roleType,
                            'is_active' => $row ? (bool) $row->is_active : true,
                        ];
                    })->values()->all(),
                ];
            })->all(),
            'profileUser' => $actor ? [
                'name' => $actor->name,
                'email' => $actor->email,
                'mobile' => $actor->mobile ?? '',
                'locale' => $actor->locale ?? 'en',
                'email_notifications' => (bool) ($actor->email_notifications ?? true),
            ] : null,
            'smtpSetting' => SmtpSetting::firstOrNew([], [
                'mail_driver' => 'smtp',
                'mail_port' => '587',
                'mail_from_name' => 'Badar Expo Solutions',
                'mail_from_email' => 'noreply@badarexpo.com',
                'mail_encryption' => 'tls',
                'verified' => false,
            ]),
            'notificationEvents' => collect(NotificationSetting::defaultEvents())->map(function (string $label, string $slug) {
                $row = NotificationSetting::where('slug', $slug)->first();
                return [
                    'slug' => $slug,
                    'setting_name' => $row?->setting_name ?? $label,
                    'send_email' => $row ? (bool) $row->send_email : true,
                    'send_push' => $row ? (bool) $row->send_push : true,
                ];
            })->values()->all(),
            'shifts' => Shift::orderBy('id')->get([
                'id',
                'name',
                'short_code',
                'color',
                'office_start_time',
                'halfday_mark_time',
                'office_end_time',
                'late_mark_duration',
                'clockin_in_day',
                'office_open_days',
            ]),
            'departments' => Department::orderBy('name')->get(['id', 'name']),
            'designations' => Designation::orderBy('name')->get(['id', 'name']),
            'roles' => Role::where('name', '!=', 'client')->orderBy('id')->get(['id', 'name', 'display_name']),
            'can' => [
                'manage_attendance' => $canAtt,
                'manage_leaves' => $canLeave,
                'manage_company' => $canCompany || $canAtt,
            ],
        ]);
    }

    public function updateAttendance(UpdateAttendanceSettingRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $cleanIps = array_values(array_unique(array_filter(array_map(
            static fn ($ip) => trim((string) $ip),
            $validated['ip_address'] ?? []
        ))));

        $setting = AttendanceSetting::firstOrNew([]);
        $setting->fill([
            'office_start_time' => $validated['office_start_time'],
            'office_end_time' => $validated['office_end_time'],
            'halfday_mark_time' => !empty($validated['halfday_mark_time']) ? $validated['halfday_mark_time'] : null,
            'late_mark_duration' => (int) $validated['late_mark_duration'],
            'late_mark_count_deduction' => (int) $validated['late_mark_count_deduction'],
            'half_day_count_deduction' => (int) $validated['half_day_count_deduction'],
            'clockin_in_day' => (int) $validated['clockin_in_day'],
            'employee_clock_in_out' => (bool) ($validated['employee_clock_in_out'] ?? false),
            'show_clock_in_button' => (bool) ($validated['show_clock_in_button'] ?? false),
            'auto_clock_in' => (bool) ($validated['auto_clock_in'] ?? false),
            'auto_clock_in_location' => $validated['auto_clock_in_location'] ?? 'office',
            'save_current_location' => (bool) ($validated['save_current_location'] ?? false),
            'ip_check' => (bool) ($validated['ip_check'] ?? false),
            'ip_address' => $cleanIps,
            'radius_check' => (bool) ($validated['radius_check'] ?? false),
            'radius' => !empty($validated['radius']) ? (int) $validated['radius'] : null,
            'week_start_from' => (string) ($validated['week_start_from'] ?? '1'),
            'allow_shift_change' => (bool) ($validated['allow_shift_change'] ?? false),
            'alert_after_status' => (bool) ($validated['alert_after_status'] ?? false),
            'alert_after' => !empty($validated['alert_after']) ? (int) $validated['alert_after'] : 60,
            'default_shift_id' => $validated['default_shift_id'] ?? null,
            'office_open_days' => array_values(array_unique(array_map('intval', $validated['office_open_days']))),
        ]);
        $setting->save();

        return back()->with('success', 'Attendance settings updated.');
    }
}
