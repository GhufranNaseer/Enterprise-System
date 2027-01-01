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
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class HrSettingsShiftsHolidaysTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $employee;
    private Shift $generalShift;
    private Shift $dayOffShift;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $perms = [
            'manage_attendance_setting',
            'manage_leave_setting',
            'manage_employee_shifts',
            'view_shift_roster',
            'view_holiday',
            'add_holiday',
            'edit_holiday',
            'delete_holiday',
            'view_attendance',
            'add_attendance',
        ];
        foreach ($perms as $pName) {
            Permission::create([
                'name' => $pName,
                'display_name' => ucwords(str_replace('_', ' ', $pName)),
                'guard_name' => 'web',
            ]);
        }

        foreach ([
            'manage_attendance_setting' => 'none',
            'manage_employee_shifts' => 'none',
            'view_shift_roster' => 'owned',
            'view_holiday' => 'all',
            'add_holiday' => 'none',
            'edit_holiday' => 'none',
            'delete_holiday' => 'none',
            'view_attendance' => 'owned',
            'add_attendance' => 'owned',
        ] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create([
                'role_id' => $empRole->id,
                'permission_id' => $perm->id,
                'scope' => $scope,
            ]);
        }

        $dept = Department::create(['name' => 'Operations']);
        $desig = Designation::create(['name' => 'Executive']);

        $this->generalShift = Shift::create([
            'name' => 'General Shift',
            'short_code' => 'GS',
            'color' => '#2563eb',
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'halfday_mark_time' => '12:00:00',
            'late_mark_duration' => 31,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
        ]);

        $this->dayOffShift = Shift::create([
            'name' => 'Day Off',
            'short_code' => 'DO',
            'color' => '#64748b',
            'office_start_time' => '00:00:00',
            'office_end_time' => '00:00:00',
            'late_mark_duration' => 0,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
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

        $this->admin = User::factory()->create(['name' => 'HR Admin', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create([
            'user_id' => $this->admin->id,
            'employee_code' => 'EMP-100',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->employee = User::factory()->create(['name' => 'Regular Staff', 'status' => 'active', 'is_employee' => true]);
        $this->employee->assignRole($empRole);
        Employee::create([
            'user_id' => $this->employee->id,
            'employee_code' => 'EMP-101',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        foreach ([$this->admin, $this->employee] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_centralized_attendance_settings_update_and_ip_whitelist_enforcement(): void
    {
        $this->actingAs($this->admin)->get('/settings?tab=attendance')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Core/Settings/Index'));

        $this->actingAs($this->admin)->post('/settings/attendance', [
            'office_start_time' => '09:15',
            'office_end_time' => '18:00',
            'halfday_mark_time' => '13:00',
            'late_mark_duration' => 20,
            'late_mark_count_deduction' => 4,
            'half_day_count_deduction' => 2,
            'clockin_in_day' => 2,
            'employee_clock_in_out' => true,
            'show_clock_in_button' => true,
            'auto_clock_in' => true,
            'auto_clock_in_location' => 'home',
            'save_current_location' => true,
            'ip_check' => true,
            'ip_address' => ['203.0.113.10', '203.0.113.11'],
            'radius_check' => true,
            'radius' => 250,
            'week_start_from' => '1',
            'allow_shift_change' => true,
            'alert_after_status' => true,
            'alert_after' => 30,
            'default_shift_id' => $this->generalShift->id,
            'office_open_days' => [1, 2, 3, 4, 5],
        ])->assertRedirect();

        $setting = AttendanceSetting::firstOrFail();
        $this->assertSame(4, (int) $setting->late_mark_count_deduction);
        $this->assertTrue((bool) $setting->auto_clock_in);
        $this->assertSame('home', $setting->auto_clock_in_location);
        $this->assertTrue((bool) $setting->ip_check);
        $this->assertSame(['203.0.113.10', '203.0.113.11'], $setting->ip_address);
        $this->assertTrue((bool) $setting->radius_check);
        $this->assertSame(250, (int) $setting->radius);
        $this->assertTrue((bool) $setting->alert_after_status);
        $this->assertSame(30, (int) $setting->alert_after);

        // Unauthorized IP (127.0.0.1) is blocked from self clock-in
        $blocked = $this->actingAs($this->employee)
            ->withServerVariables(['REMOTE_ADDR' => '198.51.100.99'])
            ->post('/attendance/clock-in', ['working_from' => 'office']);
        $blocked->assertSessionHasErrors('clock_in');
        $this->assertSame(0, Attendance::where('user_id', $this->employee->id)->count());

        // Whitelisted IP succeeds
        $allowed = $this->actingAs($this->employee)
            ->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->post('/attendance/clock-in', [
                'working_from' => 'office',
                'latitude' => 24.8607,
                'longitude' => 67.0011,
            ]);
        $allowed->assertSessionHasNoErrors();
        $this->assertSame(1, Attendance::where('user_id', $this->employee->id)->count());
    }

    public function test_shifts_crud_default_protection_and_shift_roster_syncs_with_attendance(): void
    {
        // Create evening shift
        $this->actingAs($this->admin)->post('/shifts', [
            'name' => 'Evening Shift',
            'short_code' => 'ES',
            'color' => '#9333ea',
            'office_start_time' => '14:00',
            'office_end_time' => '22:00',
            'halfday_mark_time' => '17:30',
            'late_mark_duration' => 15,
            'clockin_in_day' => 1,
            'early_clock_in' => 30,
            'office_open_days' => [1, 2, 3, 4, 5],
        ])->assertSessionHasNoErrors();

        $eveningShift = Shift::where('name', 'Evening Shift')->firstOrFail();
        $this->assertSame('ES', $eveningShift->short_code);
        $this->assertSame(30, (int) $eveningShift->early_clock_in);

        // Update evening shift
        $this->actingAs($this->admin)->put("/shifts/{$eveningShift->id}", [
            'name' => 'Evening Shift Updated',
            'short_code' => 'ESU',
            'color' => '#7e22ce',
            'office_start_time' => '14:30',
            'office_end_time' => '22:30',
            'halfday_mark_time' => '18:00',
            'late_mark_duration' => 20,
            'clockin_in_day' => 1,
            'early_clock_in' => 45,
            'office_open_days' => [1, 2, 3, 4, 5, 6],
        ])->assertSessionHasNoErrors();
        $this->assertSame('Evening Shift Updated', $eveningShift->fresh()->name);

        // Cannot delete active default shift or Day Off shift
        $this->actingAs($this->admin)->delete("/shifts/{$this->generalShift->id}")
            ->assertSessionHasErrors('delete');
        $this->actingAs($this->admin)->delete("/shifts/{$this->dayOffShift->id}")
            ->assertSessionHasErrors('delete');

        // Bulk assign Day Off shift on 2026-11-16..2026-11-17 for employee
        $this->actingAs($this->admin)->post('/shifts/roster/bulk', [
            'user_ids' => [$this->employee->id],
            'shift_id' => $this->dayOffShift->id,
            'assign_by' => 'date_range',
            'start_date' => '2026-11-16',
            'end_date' => '2026-11-17',
            'skip_holidays' => true,
            'remarks' => 'Rostered off days',
        ])->assertSessionHasNoErrors();

        $this->assertSame(2, ShiftSchedule::where('user_id', $this->employee->id)->count());

        // Verify /shifts roster view renders
        $this->actingAs($this->admin)->get('/shifts?tab=roster&month=11&year=2026')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('HR/Shifts/Index')
                ->has('shifts', 3)
            );

        // Verify Attendance Summary treats 2026-11-16 (day 16, Monday) as Day Off due to ShiftSchedule override
        $this->actingAs($this->admin)->get('/attendance?view=summary&month=11&year=2026&employee_id=' . $this->employee->id)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summaryRows.0.days.16.status', 'day_off')
            );

        // Remove roster schedule and delete unused evening shift
        $sched = ShiftSchedule::where('user_id', $this->employee->id)->firstOrFail();
        $this->actingAs($this->admin)->delete("/shifts/roster/{$sched->id}")->assertSessionHasNoErrors();
        $this->actingAs($this->admin)->delete("/shifts/{$eveningShift->id}")->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('shifts', ['id' => $eveningShift->id]);
    }

    public function test_holidays_edit_rbac_and_mark_default_weekly_holidays(): void
    {
        $this->actingAs($this->admin)->post('/holidays', [
            'date' => '2026-12-25',
            'occasion' => 'Quaid-e-Azam Day',
            'holiday_type' => 'Gazetted',
        ])->assertSessionHasNoErrors();

        $holiday = Holiday::firstOrFail();

        // Employee with edit_holiday = none receives 403
        $this->actingAs($this->employee)->put("/holidays/{$holiday->id}", [
            'date' => '2026-12-25',
            'occasion' => 'Unauthorized Edit',
            'holiday_type' => 'Gazetted',
        ])->assertForbidden();

        // Admin edits holiday
        $this->actingAs($this->admin)->put("/holidays/{$holiday->id}", [
            'date' => '2026-12-25',
            'occasion' => 'Quaid-e-Azam Day & Christmas',
            'holiday_type' => 'National',
        ])->assertSessionHasNoErrors();

        $this->assertSame('Quaid-e-Azam Day & Christmas', $holiday->fresh()->occasion);

        // Mark all Sundays (0) in 2026 as default weekly holidays, skipping existing holiday dates
        $this->actingAs($this->admin)->post('/holidays/mark-defaults', [
            'year' => 2026,
            'weekdays' => [0],
            'occasion' => 'Sunday Weekly Off',
        ])->assertSessionHasNoErrors();

        $sundayCount2026 = Holiday::where('holiday_type', 'Weekly Off')
            ->whereBetween('date', ['2026-01-01', '2026-12-31'])
            ->count();
        $this->assertSame(52, $sundayCount2026);
    }
}
