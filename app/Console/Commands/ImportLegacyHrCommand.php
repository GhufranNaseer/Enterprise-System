<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Spatie\Permission\Models\Role;

class ImportLegacyHrCommand extends Command
{
    protected $signature = 'hr:import-legacy';

    protected $description = 'Idempotently import HR records from the read-only local legacy pms_updated database into pms_revamp.';

    public function handle(): int
    {
        $legacy = DB::connection('legacy');
        $target = DB::connection('mysql');
        $summary = [];

        $log = function (string $msg) {
            $this->line($msg);
            Log::channel('single')->info('[hr:import-legacy] ' . $msg);
        };

        $safeJson = static function ($value): ?string {
            if ($value === null || $value === '' || $value === 'null') {
                return null;
            }
            json_decode((string) $value);
            return json_last_error() === JSON_ERROR_NONE ? (string) $value : null;
        };

        $safeDateTime = static function ($value): ?string {
            if ($value === null || $value === '') {
                return null;
            }
            $s = (string) $value;
            if (str_contains($s, '-00-') || str_starts_with($s, '0000-')) {
                return null;
            }
            return $s;
        };

        $log('Starting idempotent HR import from legacy (read-only) -> pms_revamp...');

        // 0. Countries (253 rows)
        $countries = $legacy->table('countries')->orderBy('id')->get();
        $countryRows = $countries->map(fn ($r) => [
            'id' => $r->id,
            'iso' => $r->iso,
            'name' => $r->name,
            'nicename' => $r->nicename,
            'phonecode' => (int) ($r->phonecode ?? 0),
            'created_at' => now(),
            'updated_at' => now(),
        ])->all();
        foreach (array_chunk($countryRows, 100) as $chunk) {
            $target->table('countries')->upsert($chunk, ['id'], ['iso', 'name', 'nicename', 'phonecode', 'updated_at']);
        }
        $validCountryIds = $countries->pluck('id')->flip()->all();
        $summary['countries'] = ['source' => count($countryRows), 'target' => $target->table('countries')->count()];

        // 1. Departments (legacy `teams`)
        $teams = $legacy->table('teams')->orderBy('id')->get();
        $deptRows = $teams->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->team_name,
            'parent_id' => $r->parent_id,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($deptRows) {
            $target->table('departments')->upsert($deptRows, ['id'], ['name', 'parent_id', 'updated_at']);
        }
        $summary['departments'] = ['source' => count($deptRows), 'target' => $target->table('departments')->count()];

        // 2. Designations
        $desigs = $legacy->table('designations')->orderBy('id')->get();
        $desigRows = $desigs->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->name,
            'parent_id' => $r->parent_id,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($desigRows) {
            $target->table('designations')->upsert($desigRows, ['id'], ['name', 'parent_id', 'updated_at']);
        }
        $summary['designations'] = ['source' => count($desigRows), 'target' => $target->table('designations')->count()];

        // 3. Users (preserve all 123 IDs so historical FKs stay intact)
        $empUserIds = $legacy->table('employee_details')->pluck('user_id')->flip()->all();
        $users = $legacy->table('users')->orderBy('id')->get();
        $userRows = $users->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->name,
            'email' => $r->email,
            'password' => $r->password,
            'status' => strtolower((string) $r->status) === 'active' ? 'active' : 'inactive',
            'is_employee' => isset($empUserIds[$r->id]) ? 1 : 0,
            'mobile' => $r->mobile,
            'gender' => $r->gender,
            'salutation' => $r->salutation,
            'image' => $r->image,
            'locale' => $r->locale ?: 'en',
            'country_id' => ($r->country_id && isset($validCountryIds[$r->country_id])) ? $r->country_id : null,
            'country_phonecode' => $r->country_phonecode ?: null,
            'login_allowed' => strtolower((string) ($r->login ?? 'enable')) === 'enable' ? 1 : 0,
            'email_notifications' => (int) ($r->email_notifications ?? 1) === 1 ? 1 : 0,
            'remember_token' => $r->remember_token,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        foreach (array_chunk($userRows, 100) as $chunk) {
            $target->table('users')->upsert(
                $chunk,
                ['id'],
                ['name', 'email', 'password', 'status', 'is_employee', 'mobile', 'gender', 'salutation', 'image', 'locale', 'country_id', 'country_phonecode', 'login_allowed', 'email_notifications', 'updated_at']
            );
        }
        $summary['users'] = ['source' => count($userRows), 'target' => $target->table('users')->count()];

        // 4. Spatie Roles + Role assignments
        $legacyRoles = $legacy->table('roles')->orderBy('id')->get();
        foreach ($legacyRoles as $lr) {
            Role::firstOrCreate(['name' => $lr->name, 'guard_name' => 'web']);
        }
        $roleNameById = $legacyRoles->pluck('name', 'id')->all();
        $roleUsers = $legacy->table('role_user')->get();
        $spatieRolesByName = Role::pluck('id', 'name')->all();
        $validUserIds = $users->pluck('id')->flip()->all();
        $modelRoleRows = [];
        foreach ($roleUsers as $ru) {
            $rName = $roleNameById[$ru->role_id] ?? null;
            $spatieRoleId = $rName ? ($spatieRolesByName[$rName] ?? null) : null;
            if ($spatieRoleId && isset($validUserIds[$ru->user_id])) {
                $modelRoleRows[] = [
                    'role_id' => $spatieRoleId,
                    'model_type' => 'App\\Models\\User',
                    'model_id' => $ru->user_id,
                ];
            }
        }
        if ($modelRoleRows) {
            $target->table('model_has_roles')->upsert($modelRoleRows, ['role_id', 'model_id', 'model_type'], ['role_id']);
        }
        $summary['roles'] = ['source' => $legacyRoles->count(), 'target' => Role::count()];

        // 5. Employees (legacy `employee_details` + real custom fields 5/6/7)
        $cfRaw = $legacy->table('custom_fields_data')
            ->where('model', 'App\\Models\\EmployeeDetails')
            ->whereIn('custom_field_id', [5, 6, 7])
            ->get();
        $cfMap = [];
        foreach ($cfRaw as $cf) {
            $cfMap[$cf->model_id][(int) $cf->custom_field_id] = $cf->value;
        }

        $empDetails = $legacy->table('employee_details')->orderBy('id')->get();
        $empRows = $empDetails->map(fn ($r) => [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'employee_code' => $r->employee_id,
            'department_id' => $r->department_id,
            'designation_id' => $r->designation_id,
            'reporting_manager_id' => ($r->reporting_to && isset($validUserIds[$r->reporting_to])) ? $r->reporting_to : null,
            'employment_type' => $r->employment_type,
            'joining_date' => $r->joining_date,
            'last_date' => $r->last_date,
            'date_of_birth' => $r->date_of_birth,
            'probation_end_date' => $r->probation_end_date,
            'notice_period_start_date' => $r->notice_period_start_date,
            'notice_period_end_date' => $r->notice_period_end_date,
            'contract_end_date' => $r->contract_end_date,
            'internship_end_date' => $r->internship_end_date,
            'marital_status' => $r->marital_status,
            'marriage_anniversary_date' => $r->marriage_anniversary_date,
            'hourly_rate' => $r->hourly_rate,
            'address' => $r->address,
            'about_me' => $r->about_me,
            'slack_username' => $r->slack_username,
            'extension_no' => $cfMap[$r->id][5] ?? null,
            'cnic_passport' => $cfMap[$r->id][6] ?? null,
            'father_husband_name' => $cfMap[$r->id][7] ?? null,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($empRows) {
            $target->table('employees')->upsert(
                $empRows,
                ['id'],
                ['user_id', 'employee_code', 'department_id', 'designation_id', 'reporting_manager_id', 'employment_type', 'joining_date', 'last_date', 'date_of_birth', 'probation_end_date', 'notice_period_start_date', 'notice_period_end_date', 'contract_end_date', 'internship_end_date', 'marital_status', 'marriage_anniversary_date', 'hourly_rate', 'address', 'about_me', 'slack_username', 'extension_no', 'cnic_passport', 'father_husband_name', 'updated_at']
            );
        }
        $summary['employees'] = ['source' => count($empRows), 'target' => $target->table('employees')->count()];

        // 6. Employee Documents & Emergency Contacts
        $docs = $legacy->table('employee_docs')->get();
        $docRows = $docs->map(fn ($r) => [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'name' => $r->name,
            'filename' => $r->filename,
            'hashname' => $r->hashname,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($docRows) {
            $target->table('employee_documents')->upsert($docRows, ['id'], ['name', 'filename', 'hashname', 'updated_at']);
        }
        $summary['employee_documents'] = ['source' => count($docRows), 'target' => $target->table('employee_documents')->count()];

        $contacts = $legacy->table('emergency_contacts')->get();
        $contactRows = $contacts->map(fn ($r) => [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'name' => $r->name,
            'email' => $r->email,
            'mobile' => $r->mobile,
            'relationship' => $r->relation ?? null,
            'address' => $r->address,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($contactRows) {
            $target->table('employee_emergency_contacts')->upsert($contactRows, ['id'], ['name', 'email', 'mobile', 'relationship', 'address', 'updated_at']);
        }
        $summary['employee_emergency_contacts'] = ['source' => count($contactRows), 'target' => $target->table('employee_emergency_contacts')->count()];

        // 7. Shifts & Shift Schedules
        $shifts = $legacy->table('employee_shifts')->orderBy('id')->get();
        $shiftRows = $shifts->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->shift_name,
            'short_code' => $r->shift_short_code,
            'color' => $r->color ?: '#2563eb',
            'office_start_time' => $r->office_start_time,
            'office_end_time' => $r->office_end_time,
            'halfday_mark_time' => $r->halfday_mark_time,
            'late_mark_duration' => (int) $r->late_mark_duration,
            'clockin_in_day' => (int) $r->clockin_in_day,
            'early_clock_in' => $r->early_clock_in,
            'office_open_days' => $safeJson($r->office_open_days),
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($shiftRows) {
            $target->table('shifts')->upsert(
                $shiftRows,
                ['id'],
                ['name', 'short_code', 'color', 'office_start_time', 'office_end_time', 'halfday_mark_time', 'late_mark_duration', 'clockin_in_day', 'early_clock_in', 'office_open_days', 'updated_at']
            );
        }
        $summary['shifts'] = ['source' => count($shiftRows), 'target' => $target->table('shifts')->count()];

        $schedules = $legacy->table('employee_shift_schedules')->get();
        $schedRows = $schedules->map(fn ($r) => [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'shift_id' => $r->employee_shift_id,
            'date' => $r->date,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($schedRows) {
            $target->table('shift_schedules')->upsert($schedRows, ['id'], ['shift_id', 'date', 'updated_at']);
        }
        $summary['shift_schedules'] = ['source' => count($schedRows), 'target' => $target->table('shift_schedules')->count()];

        // 8. Attendance Settings
        $attSettings = $legacy->table('attendance_settings')->get();
        $attSetRows = $attSettings->map(fn ($r) => [
            'id' => $r->id,
            'office_start_time' => $r->office_start_time,
            'office_end_time' => $r->office_end_time,
            'halfday_mark_time' => $r->halfday_mark_time,
            'late_mark_duration' => (int) $r->late_mark_duration,
            'late_mark_count_deduction' => (int) ($r->late_mark_count_deduction ?? 0),
            'half_day_count_deduction' => (int) ($r->half_day_count_deduction ?? 0),
            'clockin_in_day' => (int) $r->clockin_in_day,
            'employee_clock_in_out' => strtolower((string) $r->employee_clock_in_out) === 'yes' ? 1 : 0,
            'show_clock_in_button' => strtolower((string) $r->show_clock_in_button) === 'yes' ? 1 : 0,
            'office_open_days' => $safeJson($r->office_open_days),
            'default_shift_id' => $r->default_employee_shift,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($attSetRows) {
            $target->table('attendance_settings')->upsert(
                $attSetRows,
                ['id'],
                ['office_start_time', 'office_end_time', 'halfday_mark_time', 'late_mark_duration', 'late_mark_count_deduction', 'half_day_count_deduction', 'clockin_in_day', 'employee_clock_in_out', 'show_clock_in_button', 'office_open_days', 'default_shift_id', 'updated_at']
            );
        }
        $summary['attendance_settings'] = ['source' => count($attSetRows), 'target' => $target->table('attendance_settings')->count()];

        // 9. Attendances (chunked for speed & memory safety)
        $srcAttCount = (int) $legacy->table('attendances')->count();
        $legacy->table('attendances')->orderBy('id')->chunk(500, function ($chunk) use ($target, $safeDateTime) {
            $rows = [];
            foreach ($chunk as $r) {
                $rows[] = [
                    'id' => $r->id,
                    'user_id' => $r->user_id,
                    'shift_id' => $r->employee_shift_id,
                    'clock_in_time' => $safeDateTime($r->clock_in_time) ?? now(),
                    'clock_out_time' => $safeDateTime($r->clock_out_time),
                    'shift_start_time' => $safeDateTime($r->shift_start_time),
                    'shift_end_time' => $safeDateTime($r->shift_end_time),
                    'clock_in_ip' => $r->clock_in_ip,
                    'clock_out_ip' => $r->clock_out_ip,
                    'working_from' => $r->working_from,
                    'work_from_type' => $r->work_from_type,
                    'source' => $r->source,
                    'late' => strtolower((string) $r->late) === 'yes' ? 1 : 0,
                    'half_day' => strtolower((string) $r->half_day) === 'yes' ? 1 : 0,
                    'overwrite_attendance' => strtolower((string) $r->overwrite_attendance) === 'yes' ? 1 : 0,
                    'latitude' => is_numeric($r->latitude) ? $r->latitude : null,
                    'longitude' => is_numeric($r->longitude) ? $r->longitude : null,
                    'created_at' => $r->created_at ?? now(),
                    'updated_at' => $r->updated_at ?? now(),
                ];
            }
            $target->table('attendances')->upsert(
                $rows,
                ['id'],
                ['shift_id', 'clock_in_time', 'clock_out_time', 'late', 'half_day', 'working_from', 'work_from_type', 'source', 'updated_at']
            );
        });
        $summary['attendances'] = ['source' => $srcAttCount, 'target' => $target->table('attendances')->count()];

        // 10. Holidays
        $holidays = $legacy->table('holidays')->orderBy('id')->get();
        $holRows = $holidays->map(fn ($r) => [
            'id' => $r->id,
            'date' => $r->date,
            'occasion' => $r->occassion,
            'holiday_type' => $r->holiday_type,
            'event_id' => $r->event_id,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($holRows) {
            $target->table('holidays')->upsert($holRows, ['id'], ['date', 'occasion', 'holiday_type', 'event_id', 'updated_at']);
        }
        $summary['holidays'] = ['source' => count($holRows), 'target' => $target->table('holidays')->count()];

        // 11. Leave Settings & Leave Types
        $leaveSet = $legacy->table('leave_settings')->get();
        $lsRows = $leaveSet->map(fn ($r) => [
            'id' => $r->id,
            'manager_permission' => $r->manager_permission,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($lsRows) {
            $target->table('leave_settings')->upsert($lsRows, ['id'], ['manager_permission', 'updated_at']);
        }
        $summary['leave_settings'] = ['source' => count($lsRows), 'target' => $target->table('leave_settings')->count()];

        $leaveTypes = $legacy->table('leave_types')->orderBy('id')->get();
        $ltRows = $leaveTypes->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->type_name,
            'badge_code' => $r->badge_code,
            'color' => $r->color ?: '#2563eb',
            'annual_quota' => (int) $r->no_of_leaves,
            'paid' => (int) $r->paid === 1 ? 1 : 0,
            'monthly_limit' => (int) $r->monthly_limit,
            'show_in_report_grid' => (int) ($r->show_in_report_grid ?? 1) === 1 ? 1 : 0,
            'show_in_report_csv' => (int) ($r->show_in_report_csv ?? 1) === 1 ? 1 : 0,
            'show_counter_on_create' => (int) ($r->show_counter_on_create ?? 1) === 1 ? 1 : 0,
            'effective_after' => $r->effective_after,
            'effective_type' => $r->effective_type,
            'unused_leave' => $r->unused_leave,
            'encashed' => (int) ($r->encashed ?? 0) === 1 ? 1 : 0,
            'allowed_probation' => (int) ($r->allowed_probation ?? 1) === 1 ? 1 : 0,
            'allowed_notice' => (int) ($r->allowed_notice ?? 1) === 1 ? 1 : 0,
            'gender' => $safeJson($r->gender),
            'marital_status' => $safeJson($r->marital_status),
            'department' => $safeJson($r->department),
            'designation' => $safeJson($r->designation),
            'role' => $safeJson($r->role),
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        if ($ltRows) {
            $target->table('leave_types')->upsert(
                $ltRows,
                ['id'],
                ['name', 'badge_code', 'color', 'annual_quota', 'paid', 'monthly_limit', 'show_in_report_grid', 'show_in_report_csv', 'show_counter_on_create', 'effective_after', 'effective_type', 'unused_leave', 'encashed', 'allowed_probation', 'allowed_notice', 'gender', 'marital_status', 'department', 'designation', 'role', 'updated_at']
            );
        }
        $summary['leave_types'] = ['source' => count($ltRows), 'target' => $target->table('leave_types')->count()];

        // 12. Employee Leave Quotas
        $quotas = $legacy->table('employee_leave_quotas')->orderBy('id')->get();
        $qRows = $quotas->map(fn ($r) => [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'leave_type_id' => $r->leave_type_id,
            'allocated_days' => $r->no_of_leaves,
            'created_at' => $r->created_at ?? now(),
            'updated_at' => $r->updated_at ?? now(),
        ])->all();
        foreach (array_chunk($qRows, 200) as $chunk) {
            $target->table('employee_leave_quotas')->upsert($chunk, ['id'], ['allocated_days', 'updated_at']);
        }
        $summary['employee_leave_quotas'] = ['source' => count($qRows), 'target' => $target->table('employee_leave_quotas')->count()];

        // 13. Leaves
        $srcLeavesCount = (int) $legacy->table('leaves')->count();
        $legacy->table('leaves')->orderBy('id')->chunk(250, function ($chunk) use ($target, $validUserIds) {
            $rows = [];
            foreach ($chunk as $r) {
                $rows[] = [
                    'id' => $r->id,
                    'user_id' => $r->user_id,
                    'leave_type_id' => $r->leave_type_id,
                    'group_token' => $r->unique_id,
                    'duration' => $r->duration ?: 'single',
                    'half_day_type' => $r->half_day_type,
                    'leave_date' => $r->leave_date,
                    'reason' => $r->reason,
                    'status' => $r->status ?: 'pending',
                    'paid' => (int) ($r->paid ?? 1) === 1 ? 1 : 0,
                    'approve_reason' => $r->approve_reason,
                    'reject_reason' => $r->reject_reason,
                    'manager_status_permission' => $r->manager_status_permission,
                    'approved_by' => ($r->approved_by && isset($validUserIds[$r->approved_by])) ? $r->approved_by : null,
                    'approved_at' => $r->approved_at,
                    'added_by' => ($r->added_by && isset($validUserIds[$r->added_by])) ? $r->added_by : null,
                    'created_at' => $r->created_at ?? now(),
                    'updated_at' => $r->updated_at ?? now(),
                ];
            }
            $target->table('leaves')->upsert(
                $rows,
                ['id'],
                ['leave_type_id', 'group_token', 'duration', 'half_day_type', 'leave_date', 'reason', 'status', 'paid', 'approve_reason', 'reject_reason', 'approved_by', 'approved_at', 'updated_at']
            );
        });
        $summary['leaves'] = ['source' => $srcLeavesCount, 'target' => $target->table('leaves')->count()];

        $this->table(
            ['Table', 'Legacy Source', 'New Target', 'Match'],
            collect($summary)->map(fn ($v, $k) => [
                $k,
                $v['source'],
                $v['target'],
                $v['source'] === $v['target'] ? 'OK' : 'MISMATCH',
            ])->values()->all()
        );

        $log('HR import completed cleanly.');

        return self::SUCCESS;
    }
}
