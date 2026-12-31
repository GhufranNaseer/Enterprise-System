<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LeaveQuotaSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $standardEmployee;
    private User $customEmployee;
    private Employee $customEmployeeProfile;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        foreach (['manage_leave_setting', 'update_leaves_quota', 'view_employees', 'view_leave', 'add_leave'] as $permName) {
            Permission::create([
                'name' => $permName,
                'display_name' => ucwords(str_replace('_', ' ', $permName)),
                'guard_name' => 'web',
            ]);
        }

        $dept = Department::create(['name' => 'Software Development']);
        $desig = Designation::create(['name' => 'Software Engineer']);

        $this->admin = User::factory()->create([
            'name' => 'Administrator',
            'status' => 'active',
            'is_employee' => true,
        ]);
        $this->admin->assignRole($adminRole);

        $this->standardEmployee = User::factory()->create([
            'name' => 'Standard Employee',
            'status' => 'active',
            'is_employee' => true,
            'gender' => 'male',
        ]);
        $this->standardEmployee->assignRole($empRole);
        Employee::create([
            'user_id' => $this->standardEmployee->id,
            'employee_code' => 'EMP-101',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'marital_status' => 'unmarried',
            'joining_date' => '2025-01-01',
        ]);

        $this->customEmployee = User::factory()->create([
            'name' => 'Custom Quota Employee',
            'status' => 'active',
            'is_employee' => true,
            'gender' => 'male',
        ]);
        $this->customEmployee->assignRole($empRole);
        $this->customEmployeeProfile = Employee::create([
            'user_id' => $this->customEmployee->id,
            'employee_code' => 'EMP-102',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'marital_status' => 'married',
            'joining_date' => '2025-01-01',
        ]);
    }

    public function test_admin_can_create_and_edit_global_leave_type_while_preserving_custom_employee_overrides(): void
    {
        // 1. Create Casual Leave with annual_quota = 8
        $createRes = $this->actingAs($this->admin)->post('/settings/leave-types', [
            'name' => 'Casual',
            'badge_code' => 'CL',
            'color' => '#0F29C0',
            'annual_quota' => 8,
            'monthly_limit' => 2,
            'paid' => true,
            'show_in_report_grid' => true,
            'show_in_report_csv' => true,
            'show_counter_on_create' => true,
            'unused_leave' => 'carry forward',
            'allowed_probation' => true,
            'allowed_notice' => true,
        ]);
        $createRes->assertRedirect();

        $casual = LeaveType::where('name', 'Casual')->firstOrFail();
        $this->assertSame(8, (int) $casual->annual_quota);
        $this->assertSame('CL', $casual->badge_code);

        // Both employees automatically received 8.00 days
        $this->assertEquals(8.0, (float) EmployeeLeaveQuota::where('user_id', $this->standardEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));
        $this->assertEquals(8.0, (float) EmployeeLeaveQuota::where('user_id', $this->customEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));

        // 2. Give Custom Quota Employee an individual override of 12 days
        $overrideRes = $this->actingAs($this->admin)->put("/employees/{$this->customEmployeeProfile->id}/leave-quotas/{$casual->id}", [
            'allocated_days' => 12,
        ]);
        $overrideRes->assertRedirect();
        $this->assertEquals(12.0, (float) EmployeeLeaveQuota::where('user_id', $this->customEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));

        // 3. Edit Global Casual Leave from 8 -> 10 with quota_sync_mode = preserve_custom
        $updateRes = $this->actingAs($this->admin)->put("/settings/leave-types/{$casual->id}", [
            'name' => 'Casual Leave',
            'badge_code' => 'CL',
            'color' => '#0F29C0',
            'annual_quota' => 10,
            'monthly_limit' => 2,
            'paid' => true,
            'show_in_report_grid' => true,
            'show_in_report_csv' => true,
            'show_counter_on_create' => true,
            'unused_leave' => 'carry forward',
            'allowed_probation' => true,
            'allowed_notice' => true,
            'quota_sync_mode' => 'preserve_custom',
        ]);
        $updateRes->assertRedirect();

        $this->assertSame(10, (int) $casual->fresh()->annual_quota);
        // Standard employee moved from 8 -> 10, while custom employee kept 12!
        $this->assertEquals(10.0, (float) EmployeeLeaveQuota::where('user_id', $this->standardEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));
        $this->assertEquals(12.0, (float) EmployeeLeaveQuota::where('user_id', $this->customEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));

        // Verify LeaveBalanceService reflects 10 for standard and 12 (is_custom = true) for custom employee
        $balances = app(LeaveBalanceService::class);
        $stdBalance = $balances->forUser($this->standardEmployee->id, '2026-10-15', null, true);
        $custBalance = $balances->forUser($this->customEmployee->id, '2026-10-15', null, true);

        $this->assertEquals(10.0, $stdBalance[0]['allocated']);
        $this->assertFalse($stdBalance[0]['is_custom']);
        $this->assertEquals(12.0, $custBalance[0]['allocated']);
        $this->assertTrue($custBalance[0]['is_custom']);

        // 4. Reset Custom Employee back to global company defaults (10)
        $resetRes = $this->actingAs($this->admin)->post("/employees/{$this->customEmployeeProfile->id}/leave-quotas/reset");
        $resetRes->assertRedirect();
        $this->assertEquals(10.0, (float) EmployeeLeaveQuota::where('user_id', $this->customEmployee->id)->where('leave_type_id', $casual->id)->value('allocated_days'));
    }

    public function test_employee_without_leave_quota_permission_cannot_edit_global_or_individual_quotas(): void
    {
        $lt = LeaveType::create([
            'name' => 'Sick Leave',
            'badge_code' => 'S',
            'color' => '#16813D',
            'annual_quota' => 7,
            'monthly_limit' => 0,
            'paid' => true,
        ]);

        PermissionScope::create([
            'user_id' => $this->standardEmployee->id,
            'permission_name' => 'update_leaves_quota',
            'scope' => 'none',
        ]);
        PermissionScope::create([
            'user_id' => $this->standardEmployee->id,
            'permission_name' => 'manage_leave_setting',
            'scope' => 'none',
        ]);

        $this->actingAs($this->standardEmployee)
            ->put("/settings/leave-types/{$lt->id}", [
                'name' => 'Sick Leave',
                'color' => '#16813D',
                'annual_quota' => 50,
                'monthly_limit' => 0,
            ])
            ->assertStatus(403);

        $this->actingAs($this->standardEmployee)
            ->put("/employees/{$this->customEmployeeProfile->id}/leave-quotas/{$lt->id}", [
                'allocated_days' => 50,
            ])
            ->assertStatus(403);
    }
}
