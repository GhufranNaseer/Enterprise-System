<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class HrReportsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $ownedEmployee;
    private User $blockedEmployee;
    private Shift $shift;
    private LeaveType $casualLeave;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        foreach (['view_attendance_report', 'view_leave_report'] as $pName) {
            Permission::create([
                'name' => $pName,
                'display_name' => ucwords(str_replace('_', ' ', $pName)),
                'guard_name' => 'web',
            ]);
        }

        // Default employee role has 'none' for reports
        foreach (['view_attendance_report' => 'none', 'view_leave_report' => 'none'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create([
                'role_id' => $empRole->id,
                'permission_id' => $perm->id,
                'scope' => $scope,
            ]);
        }

        $dept = Department::create(['name' => 'Finance']);
        $desig = Designation::create(['name' => 'Analyst']);

        $this->shift = Shift::create([
            'name' => 'General Shift',
            'short_code' => 'GS',
            'color' => '#2563eb',
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'halfday_mark_time' => '12:00:00',
            'late_mark_duration' => 30,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
        ]);

        AttendanceSetting::create([
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'halfday_mark_time' => '12:00:00',
            'late_mark_duration' => 30,
            'late_mark_count_deduction' => 3,
            'half_day_count_deduction' => 2,
            'clockin_in_day' => 1,
            'employee_clock_in_out' => true,
            'show_clock_in_button' => true,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
            'default_shift_id' => $this->shift->id,
        ]);

        $this->casualLeave = LeaveType::create([
            'name' => 'Casual Leave',
            'color' => '#16a34a',
            'annual_quota' => 10,
            'paid' => true,
        ]);

        $this->admin = User::factory()->create(['name' => 'Admin Executive', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create([
            'user_id' => $this->admin->id,
            'employee_code' => 'EMP-010',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->ownedEmployee = User::factory()->create(['name' => 'Owned Report User', 'status' => 'active', 'is_employee' => true, 'customised_permissions' => true]);
        $this->ownedEmployee->assignRole($empRole);
        Employee::create([
            'user_id' => $this->ownedEmployee->id,
            'employee_code' => 'EMP-011',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->blockedEmployee = User::factory()->create(['name' => 'No Report Access', 'status' => 'active', 'is_employee' => true]);
        $this->blockedEmployee->assignRole($empRole);
        Employee::create([
            'user_id' => $this->blockedEmployee->id,
            'employee_code' => 'EMP-012',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        PermissionScope::resetUserToRoleDefaults($this->admin);
        PermissionScope::resetUserToRoleDefaults($this->blockedEmployee);

        // Give ownedEmployee custom 'owned' scope on both reports
        foreach (['view_attendance_report', 'view_leave_report'] as $pName) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            PermissionScope::updateOrCreate(
                ['user_id' => $this->ownedEmployee->id, 'permission_id' => $perm->id],
                ['permission_name' => $pName, 'scope' => 'owned']
            );
        }
        PermissionScope::flushCache($this->ownedEmployee->id);

        foreach ([$this->admin, $this->ownedEmployee, $this->blockedEmployee] as $u) {
            EmployeeLeaveQuota::create([
                'user_id' => $u->id,
                'leave_type_id' => $this->casualLeave->id,
                'allocated_days' => 10,
            ]);
        }
    }

    public function test_attendance_and_leave_reports_compute_metrics_exports_and_enforce_scoped_rbac(): void
    {
        // Seed 3 late punches (1 deduction) + 1 approved paid leave for ownedEmployee in Nov 2026
        foreach (['2026-11-02', '2026-11-03', '2026-11-04'] as $dateStr) {
            Attendance::create([
                'user_id' => $this->ownedEmployee->id,
                'shift_id' => $this->shift->id,
                'clock_in_time' => "{$dateStr} 05:00:00", // 10:00 PKT
                'clock_out_time' => "{$dateStr} 12:30:00", // 17:30 PKT
                'late' => true,
                'half_day' => false,
                'source' => 'manual',
            ]);
        }

        Leave::create([
            'user_id' => $this->ownedEmployee->id,
            'leave_type_id' => $this->casualLeave->id,
            'leave_date' => '2026-11-05',
            'duration' => 'single',
            'status' => 'approved',
            'paid' => true,
            'reason' => 'Personal work',
        ]);

        Leave::create([
            'user_id' => $this->ownedEmployee->id,
            'leave_type_id' => $this->casualLeave->id,
            'leave_date' => '2026-11-06',
            'duration' => 'single',
            'status' => 'pending',
            'paid' => true,
            'reason' => 'Pending leave',
        ]);

        // 1. Blocked employee (scope = none) gets 403 on /reports
        $this->actingAs($this->blockedEmployee)
            ->get('/reports')
            ->assertForbidden();

        // 2. Owned employee (scope = owned) sees ONLY their own row (1 row, 3 present, 3 late, 1 deduction, 1 approved leave)
        $this->actingAs($this->ownedEmployee)
            ->get('/reports?tab=attendance&start_date=2026-11-02&end_date=2026-11-07')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('HR/Reports/Index')
                ->has('attendanceReport.rows', 1)
                ->where('attendanceReport.rows.0.user_id', $this->ownedEmployee->id)
                ->where('attendanceReport.rows.0.present', 3)
                ->where('attendanceReport.rows.0.late', 3)
                ->where('attendanceReport.rows.0.leaves', fn ($v) => (float) $v === 1.0)
                ->where('attendanceReport.rows.0.deductions', fn ($v) => (float) $v === 1.0)
                ->has('leaveReport.rows', 1)
                ->where('leaveReport.rows.0.approved_days', fn ($v) => (float) $v === 1.0)
                ->where('leaveReport.rows.0.pending_days', fn ($v) => (float) $v === 1.0)
                ->where('leaveReport.rows.0.quota_remaining', fn ($v) => (float) $v === 8.0)
            );

        // Owned employee gets 403 trying to view Admin's leave breakdown, 200 on own
        $this->actingAs($this->ownedEmployee)
            ->getJson("/reports/leaves/{$this->admin->id}?start_date=2026-11-01&end_date=2026-11-30")
            ->assertForbidden();

        $this->actingAs($this->ownedEmployee)
            ->getJson("/reports/leaves/{$this->ownedEmployee->id}?start_date=2026-11-01&end_date=2026-11-30")
            ->assertOk()
            ->assertJsonPath('user_id', $this->ownedEmployee->id);

        // 3. Admin sees all 3 active employees and can stream CSV exports
        $this->actingAs($this->admin)
            ->get('/reports?tab=leaves&start_date=2026-11-02&end_date=2026-11-07')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('attendanceReport.rows', 3)
                ->has('leaveReport.rows', 3)
            );

        $this->actingAs($this->admin)
            ->get('/reports/attendance/export?start_date=2026-11-02&end_date=2026-11-07')
            ->assertOk();

        $this->actingAs($this->admin)
            ->get('/reports/leaves/export?start_date=2026-11-02&end_date=2026-11-07')
            ->assertOk();
    }
}
