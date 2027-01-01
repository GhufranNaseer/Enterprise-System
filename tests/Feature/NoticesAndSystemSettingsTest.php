<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\Core\Settings\Models\ModuleSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Notices\Models\Notice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class NoticesAndSystemSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $employee;
    private Department $itDept;
    private Department $salesDept;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        foreach (['view_notice', 'add_notice', 'edit_notice', 'delete_notice', 'manage_company_setting', 'manage_attendance_setting'] as $pName) {
            Permission::create(['name' => $pName, 'display_name' => ucwords(str_replace('_', ' ', $pName)), 'guard_name' => 'web']);
        }

        foreach (['view_notice' => 'all', 'add_notice' => 'none', 'edit_notice' => 'none', 'delete_notice' => 'none', 'manage_company_setting' => 'none'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $perm->id, 'scope' => $scope]);
        }

        $this->itDept = Department::create(['name' => 'IT']);
        $this->salesDept = Department::create(['name' => 'Sales']);
        $desig = Designation::create(['name' => 'Executive']);

        $this->admin = User::factory()->create(['name' => 'Admin User', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $this->itDept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->employee = User::factory()->create(['name' => 'IT Staff', 'status' => 'active', 'is_employee' => true, 'password' => Hash::make('OldPass@123')]);
        $this->employee->assignRole($empRole);
        Employee::create(['user_id' => $this->employee->id, 'employee_code' => 'EMP-02', 'department_id' => $this->itDept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        foreach ([$this->admin, $this->employee] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_notice_board_department_targeting_rbac_and_mark_read(): void
    {
        // Admin creates 1 global notice and 1 Sales-only notice
        $this->actingAs($this->admin)->post('/notices', [
            'heading' => 'Company Townhall',
            'description' => 'Friday at 4 PM',
            'department_id' => null,
        ])->assertSessionHasNoErrors();

        $this->actingAs($this->admin)->post('/notices', [
            'heading' => 'Sales Target Meeting',
            'description' => 'Sales team only',
            'department_id' => $this->salesDept->id,
        ])->assertSessionHasNoErrors();

        // IT employee sees only Company Townhall (1 notice), not Sales-only notice
        $this->actingAs($this->employee)->get('/notices')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('HR/Notices/Index')
                ->has('notices', 1)
                ->where('notices.0.heading', 'Company Townhall')
                ->where('notices.0.is_read', false)
            );

        $townhall = Notice::where('heading', 'Company Townhall')->firstOrFail();

        // Employee marks notice as read
        $this->actingAs($this->employee)->post("/notices/{$townhall->id}/read")
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('notice_views', [
            'notice_id' => $townhall->id,
            'user_id' => $this->employee->id,
        ]);

        // Employee cannot delete notice (403)
        $this->actingAs($this->employee)->delete("/notices/{$townhall->id}")
            ->assertForbidden();
    }

    public function test_company_profile_security_and_module_settings(): void
    {
        // Admin updates Company & App settings
        $this->actingAs($this->admin)->post('/settings/company', [
            'company_name' => 'Badar Expo Solutions Pvt Ltd',
            'company_email' => 'hr@badarexpo.com',
            'timezone' => 'Asia/Karachi',
            'date_format' => 'd-m-Y',
            'time_format' => 'h:i a',
            'currency_code' => 'PKR',
            'currency_symbol' => 'Rs.',
        ])->assertSessionHasNoErrors();

        $this->assertSame('Badar Expo Solutions Pvt Ltd', CompanySetting::firstOrFail()->company_name);

        // Admin updates Module visibility
        $this->actingAs($this->admin)->post('/settings/modules', [
            'modules' => [
                ['module_name' => 'notices', 'display_name' => 'Notice Board', 'is_active' => true],
                ['module_name' => 'leads', 'display_name' => 'Leads & CRM', 'is_active' => false],
            ],
        ])->assertSessionHasNoErrors();

        $this->assertFalse((bool) ModuleSetting::where('module_name', 'leads')->firstOrFail()->is_active);

        // Employee updates own profile & password
        $this->actingAs($this->employee)->post('/settings/profile', [
            'name' => 'IT Staff Updated',
            'email' => $this->employee->email,
            'mobile' => '03001234567',
            'locale' => 'en',
            'email_notifications' => false,
        ])->assertSessionHasNoErrors();

        $this->assertSame('IT Staff Updated', $this->employee->fresh()->name);

        $this->actingAs($this->employee)->post('/settings/password', [
            'current_password' => 'OldPass@123',
            'password' => 'NewPass@123',
            'password_confirmation' => 'NewPass@123',
        ])->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('NewPass@123', $this->employee->fresh()->password));
    }
}
