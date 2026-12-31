<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceAuditLog;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AttendanceParityTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $manager;
    private User $subordinate;
    private Shift $generalShift;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $perms = [
            'view_attendance',
            'add_attendance',
            'edit_attendance',
            'delete_attendance',
            'view_attendance_logs',
            'manage_attendance_setting',
        ];
        foreach ($perms as $pName) {
            Permission::create([
                'name' => $pName,
                'display_name' => ucwords(str_replace('_', ' ', $pName)),
                'guard_name' => 'web',
            ]);
        }

        // Employee role: view_attendance = owned, edit_attendance = owned, delete_attendance = none, view_attendance_logs = none
        foreach (['view_attendance' => 'owned', 'add_attendance' => 'none', 'edit_attendance' => 'owned', 'delete_attendance' => 'none', 'view_attendance_logs' => 'none'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create([
                'role_id' => $empRole->id,
                'permission_id' => $perm->id,
                'scope' => $scope,
            ]);
        }

        $dept = Department::create(['name' => 'Operations']);
        $desig = Designation::create(['name' => 'Coordinator']);

        $this->generalShift = Shift::create([
            'name' => 'General Shift',
            'short_code' => 'GS',
            'color' => '#99C7F1',
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'halfday_mark_time' => '12:00:00',
            'late_mark_duration' => 31,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6], // Mon-Sat
        ]);

        AttendanceSetting::create([
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'halfday_mark_time' => '12:00:00',
            'late_mark_duration' => 31,
            'late_mark_count_deduction' => 3,
            'half_day_count_deduction' => 2,
            'clockin_in_day' => 1,
            'employee_clock_in_out' => true,
            'show_clock_in_button' => true,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
            'default_shift_id' => $this->generalShift->id,
        ]);

        $this->admin = User::factory()->create(['name' => 'Admin HR', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->manager = User::factory()->create(['name' => 'Reporting Manager', 'status' => 'active', 'is_employee' => true]);
        $this->manager->assignRole($empRole);
        Employee::create(['user_id' => $this->manager->id, 'employee_code' => 'EMP-02', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->subordinate = User::factory()->create(['name' => 'Team Member', 'status' => 'active', 'is_employee' => true]);
        $this->subordinate->assignRole($empRole);
        Employee::create([
            'user_id' => $this->subordinate->id,
            'employee_code' => 'EMP-03',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'reporting_manager_id' => $this->manager->id,
            'joining_date' => '2025-01-01',
        ]);

        foreach ([$this->admin, $this->manager, $this->subordinate] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_asia_karachi_timezone_conversion_late_half_day_deductions_and_audit_diffs(): void
    {
        // 1. Mark 3 Late days (3 lates = 1 day deduction) and 2 Half-Days (2 half-days = 1 day deduction) in November 2026
        foreach (['2026-11-02', '2026-11-03', '2026-11-04'] as $d) {
            $res = $this->actingAs($this->admin)->post('/attendance', [
                'user_id' => $this->subordinate->id,
                'shift_id' => $this->generalShift->id,
                'date' => $d,
                'clock_in_time' => '10:05', // 10:05 PKT (> 09:31 late threshold) -> stored as 05:05 UTC!
                'clock_out_time' => '17:30', // 17:30 PKT -> stored as 12:30 UTC!
                'working_from' => 'office',
                'auto_detect_flags' => true,
            ]);
            $res->assertRedirect();
        }

        foreach (['2026-11-05', '2026-11-06'] as $d) {
            $this->actingAs($this->admin)->post('/attendance', [
                'user_id' => $this->subordinate->id,
                'shift_id' => $this->generalShift->id,
                'date' => $d,
                'clock_in_time' => '12:30', // >= 12:00 halfday_mark_time -> auto half_day = true!
                'clock_out_time' => '17:30',
                'working_from' => 'office',
                'auto_detect_flags' => true,
            ])->assertRedirect();
        }

        // Verify UTC storage in DB: 10:05 PKT = 05:05 UTC
        $firstAtt = Attendance::where('user_id', $this->subordinate->id)->orderBy('clock_in_time')->firstOrFail();
        $this->assertSame('05:05', Carbon::parse($firstAtt->getRawOriginal('clock_in_time'), 'UTC')->format('H:i'));
        $this->assertTrue($firstAtt->late);
        $this->assertFalse($firstAtt->half_day);

        // Edit first record clock-out from 17:30 PKT to 18:15 PKT and verify changed_fields audit diff
        $this->actingAs($this->admin)->put("/attendance/{$firstAtt->id}", [
            'shift_id' => $this->generalShift->id,
            'date' => '2026-11-02',
            'clock_in_time' => '10:05',
            'clock_out_time' => '18:15',
            'working_from' => 'office',
            'late' => true,
            'half_day' => false,
            'edit_reason' => 'Verified overtime clock-out',
        ])->assertRedirect();

        $updateLog = AttendanceAuditLog::where('attendance_id', $firstAtt->id)->where('action', 'updated')->firstOrFail();
        $this->assertSame('Verified overtime clock-out', $updateLog->reason);
        $this->assertArrayHasKey('clock_out_time', $updateLog->changed_fields ?? []);

        // Inspect Summary matrix deductions for Subordinate in Nov 2026: 3 lates -> 1d deduction, 2 half-days -> 1d deduction = 2 total deductions
        $summaryRes = $this->actingAs($this->admin)->get('/attendance?view=summary&month=11&year=2026&employee_id=' . $this->subordinate->id);
        $summaryRes->assertOk();
        $summaryRes->assertInertia(fn (Assert $page) => $page
            ->component('HR/Attendance/Index')
            ->has('summaryRows', 1)
            ->where('summaryRows.0.totals.present', 5)
            ->where('summaryRows.0.totals.late', 3)
            ->where('summaryRows.0.totals.half_day', 2)
            ->where('summaryRows.0.totals.late_deduction', 1)
            ->where('summaryRows.0.totals.half_day_deduction', 1)
            ->where('summaryRows.0.totals.total_deductions', 2)
        );
    }

    public function test_reporting_manager_with_owned_scope_can_view_and_inspect_direct_reports_but_not_unrelated_staff(): void
    {
        // Admin punch (unrelated to Manager) and Subordinate punch (reports to Manager)
        Attendance::create([
            'user_id' => $this->admin->id,
            'shift_id' => $this->generalShift->id,
            'clock_in_time' => '2026-11-10 04:00:00',
            'clock_out_time' => '2026-11-10 12:30:00',
            'source' => 'biometric',
            'clock_in_ip' => 'SYZ8241200977',
        ]);

        Attendance::create([
            'user_id' => $this->subordinate->id,
            'shift_id' => $this->generalShift->id,
            'clock_in_time' => '2026-11-10 04:05:00',
            'clock_out_time' => '2026-11-10 12:35:00',
            'source' => 'biometric',
            'clock_in_ip' => 'SYZ8241200977',
        ]);

        // Manager (view_attendance = owned) sees themselves + direct report (2 employees), NOT Admin!
        $mgrRes = $this->actingAs($this->manager)->get('/attendance?view=summary&month=11&year=2026');
        $mgrRes->assertOk();
        $mgrRes->assertInertia(fn (Assert $page) => $page
            ->where('reportingTeamCount', 1)
            ->has('summaryRows', 2)
        );

        // Manager can inspect subordinate's day detail (09:05:00 AM PKT from 04:05:00 UTC), but gets 403 for Admin
        $dayOk = $this->actingAs($this->manager)->getJson('/attendance/show-day?user_id=' . $this->subordinate->id . '&date=2026-11-10');
        $dayOk->assertOk()
            ->assertJsonPath('entries.0.clock_in_label', '09:05:00 AM')
            ->assertJsonPath('entries.0.is_biometric', true);

        $dayForbidden = $this->actingAs($this->manager)->getJson('/attendance/show-day?user_id=' . $this->admin->id . '&date=2026-11-10');
        $dayForbidden->assertForbidden();
    }
}
