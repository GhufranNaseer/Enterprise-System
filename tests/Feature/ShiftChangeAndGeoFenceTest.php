<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\Core\Settings\Models\CompanyAddress;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\EmployeeShiftChangeRequest;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ShiftChangeAndGeoFenceTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $manager;
    private User $employee;
    private Shift $generalShift;
    private Shift $eveningShift;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        foreach (['manage_employee_shifts', 'view_shift_roster', 'manage_company_setting', 'manage_attendance_setting', 'view_attendance', 'add_attendance'] as $pName) {
            Permission::create(['name' => $pName, 'display_name' => ucwords(str_replace('_', ' ', $pName)), 'guard_name' => 'web']);
        }

        foreach (['manage_employee_shifts' => 'none', 'view_shift_roster' => 'owned', 'view_attendance' => 'owned', 'add_attendance' => 'owned'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $perm->id, 'scope' => $scope]);
        }

        $dept = Department::create(['name' => 'Operations']);
        $desig = Designation::create(['name' => 'Executive']);

        $this->generalShift = Shift::create([
            'name' => 'General Shift',
            'short_code' => 'GS',
            'color' => '#2563eb',
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'late_mark_duration' => 30,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
        ]);

        $this->eveningShift = Shift::create([
            'name' => 'Evening Shift',
            'short_code' => 'ES',
            'color' => '#9333ea',
            'office_start_time' => '14:00:00',
            'office_end_time' => '22:00:00',
            'late_mark_duration' => 30,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
        ]);

        AttendanceSetting::create([
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'late_mark_duration' => 30,
            'late_mark_count_deduction' => 3,
            'half_day_count_deduction' => 2,
            'clockin_in_day' => 1,
            'employee_clock_in_out' => true,
            'show_clock_in_button' => true,
            'allow_shift_change' => true,
            'radius_check' => true,
            'radius' => 200,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
            'default_shift_id' => $this->generalShift->id,
        ]);

        $this->admin = User::factory()->create(['name' => 'HR Admin', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->manager = User::factory()->create(['name' => 'Manager', 'status' => 'active', 'is_employee' => true]);
        $this->manager->assignRole($empRole);
        Employee::create(['user_id' => $this->manager->id, 'employee_code' => 'EMP-02', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->employee = User::factory()->create(['name' => 'Staff Member', 'status' => 'active', 'is_employee' => true]);
        $this->employee->assignRole($empRole);
        Employee::create([
            'user_id' => $this->employee->id,
            'employee_code' => 'EMP-03',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'reporting_manager_id' => $this->manager->id,
            'joining_date' => '2025-01-01',
        ]);

        foreach ([$this->admin, $this->manager, $this->employee] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_employee_shift_change_request_and_manager_approval_updates_roster(): void
    {
        $this->actingAs($this->employee)->post('/shifts/change-requests', [
            'date' => '2026-11-20',
            'requested_shift_id' => $this->eveningShift->id,
            'reason' => 'Doctor appointment in morning',
        ])->assertSessionHasNoErrors();

        $req = EmployeeShiftChangeRequest::where('user_id', $this->employee->id)->firstOrFail();
        $this->assertSame('waiting', $req->status);

        // Reporting manager approves direct report's request
        $this->actingAs($this->manager)->post("/shifts/change-requests/{$req->id}/approve")
            ->assertSessionHasNoErrors();

        $this->assertSame('accepted', $req->fresh()->status);
        $this->assertDatabaseHas('shift_schedules', [
            'user_id' => $this->employee->id,
            'shift_id' => $this->eveningShift->id,
        ]);

        // When allow_shift_change = false, employee receives 403
        AttendanceSetting::firstOrFail()->update(['allow_shift_change' => false]);
        $this->actingAs($this->employee)->post('/shifts/change-requests', [
            'date' => '2026-11-21',
            'requested_shift_id' => $this->eveningShift->id,
        ])->assertForbidden();
    }

    public function test_business_address_crud_and_geofence_radius_enforcement_on_clock_in(): void
    {
        // Admin adds Karachi Head Office at (24.8607, 67.0011)
        $this->actingAs($this->admin)->post('/settings/business-addresses', [
            'location' => 'Karachi Head Office',
            'address' => 'Shahrah-e-Faisal, Karachi',
            'latitude' => 24.8607,
            'longitude' => 67.0011,
            'is_default' => true,
        ])->assertSessionHasNoErrors();

        $addr = CompanyAddress::firstOrFail();
        $this->assertTrue($addr->is_default);

        // 1. Missing GPS coordinates -> blocked
        $this->actingAs($this->employee)->post('/attendance/clock-in', [
            'working_from' => 'office',
        ])->assertSessionHasErrors('clock_in');

        // 2. Out-of-radius GPS (~5km away) -> blocked
        $this->actingAs($this->employee)->post('/attendance/clock-in', [
            'working_from' => 'office',
            'latitude' => 24.9050,
            'longitude' => 67.0500,
        ])->assertSessionHasErrors('clock_in');

        $this->assertSame(0, Attendance::where('user_id', $this->employee->id)->count());

        // 3. Within 200m radius (~30m away) -> allowed
        $this->actingAs($this->employee)->post('/attendance/clock-in', [
            'working_from' => 'office',
            'latitude' => 24.8609,
            'longitude' => 67.0012,
        ])->assertSessionHasNoErrors();

        $this->assertSame(1, Attendance::where('user_id', $this->employee->id)->count());
    }
}
