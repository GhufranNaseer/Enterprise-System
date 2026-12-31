<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionModule;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ScopedPermissionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_inheritance_custom_override_reset_and_owned_scoping(): void
    {
        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $empMod = PermissionModule::create([
            'id' => 2,
            'module_name' => 'employees',
            'display_name' => 'Employees',
            'sort_order' => 1,
        ]);
        $attMod = PermissionModule::create([
            'id' => 4,
            'module_name' => 'attendance',
            'display_name' => 'Attendance',
            'sort_order' => 2,
        ]);
        $setMod = PermissionModule::create([
            'id' => 20,
            'module_name' => 'settings',
            'display_name' => 'Settings',
            'sort_order' => 3,
        ]);

        $pViewEmp = Permission::create([
            'name' => 'view_employees',
            'display_name' => 'View Employees',
            'guard_name' => 'web',
            'module_id' => $empMod->id,
            'is_custom' => false,
            'allowed_permissions' => json_encode(['all', 'added', 'owned', 'both', 'none']),
        ]);
        $pViewAtt = Permission::create([
            'name' => 'view_attendance',
            'display_name' => 'View Attendance',
            'guard_name' => 'web',
            'module_id' => $attMod->id,
            'is_custom' => false,
            'allowed_permissions' => json_encode(['all', 'added', 'owned', 'both', 'none']),
        ]);
        $pManageRoles = Permission::create([
            'name' => 'manage_role_permission_setting',
            'display_name' => 'Manage Role Permission Setting',
            'guard_name' => 'web',
            'module_id' => $setMod->id,
            'is_custom' => true,
            'allowed_permissions' => json_encode(['all', 'none']),
        ]);
        $pViewDept = Permission::create([
            'name' => 'view_department',
            'display_name' => 'View Department',
            'guard_name' => 'web',
            'module_id' => $empMod->id,
            'is_custom' => true,
            'allowed_permissions' => json_encode(['all', 'none']),
        ]);
        $pAddDept = Permission::create([
            'name' => 'add_department',
            'display_name' => 'Add Department',
            'guard_name' => 'web',
            'module_id' => $empMod->id,
            'is_custom' => true,
            'allowed_permissions' => json_encode(['all', 'none']),
        ]);
        $pEditDept = Permission::create([
            'name' => 'edit_department',
            'display_name' => 'Edit Department',
            'guard_name' => 'web',
            'module_id' => $empMod->id,
            'is_custom' => true,
            'allowed_permissions' => json_encode(['all', 'none']),
        ]);
        $pDelDept = Permission::create([
            'name' => 'delete_department',
            'display_name' => 'Delete Department',
            'guard_name' => 'web',
            'module_id' => $empMod->id,
            'is_custom' => true,
            'allowed_permissions' => json_encode(['all', 'none']),
        ]);

        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pViewEmp->id, 'scope' => 'owned']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pViewAtt->id, 'scope' => 'owned']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pManageRoles->id, 'scope' => 'none']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pViewDept->id, 'scope' => 'all']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pAddDept->id, 'scope' => 'none']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pEditDept->id, 'scope' => 'none']);
        RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $pDelDept->id, 'scope' => 'none']);

        $admin = User::create([
            'name' => 'Admin User',
            'email' => 'admin@test.com',
            'password' => Hash::make('password'),
            'status' => 'active',
            'is_employee' => true,
        ]);
        $admin->assignRole($adminRole);
        Employee::create(['user_id' => $admin->id, 'employee_code' => 'EMP-1']);

        $ghufran = User::create([
            'name' => 'Muhammad Ghufran',
            'email' => 'ghufran@test.com',
            'password' => Hash::make('password'),
            'status' => 'active',
            'is_employee' => true,
        ]);
        $ghufran->assignRole($empRole);
        $ghufranEmp = Employee::create(['user_id' => $ghufran->id, 'employee_code' => '1204']);
        PermissionScope::resetUserToRoleDefaults($ghufran);

        Attendance::create([
            'user_id' => $admin->id,
            'clock_in_time' => now()->setTime(9, 0),
            'working_from' => 'office',
        ]);
        Attendance::create([
            'user_id' => $ghufran->id,
            'clock_in_time' => now()->setTime(9, 15),
            'working_from' => 'office',
        ]);

        // 1. Ghufran only sees himself on /employees and /attendance, and gets 403 on /roles-permissions
        $this->actingAs($ghufran)
            ->get('/employees')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('HR/Employees/Index')
                ->has('employees.data', 1)
                ->where('employees.data.0.user_id', $ghufran->id)
            );

        $this->actingAs($ghufran)
            ->get('/attendance')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('HR/Attendance/Index')
                ->has('summaryRows', 1)
                ->where('summaryRows.0.user_id', $ghufran->id)
            );

        $this->actingAs($ghufran)
            ->get('/roles-permissions')
            ->assertForbidden();

        // Ghufran can view /departments (can.add = false) but CANNOT create a department!
        $this->actingAs($ghufran)
            ->get('/departments')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('HR/Departments/Index')
                ->where('can.add', false)
                ->where('can.edit', false)
                ->where('can.delete', false)
            );

        $this->actingAs($ghufran)
            ->post('/departments', ['name' => 'Unauthorized Dept'])
            ->assertForbidden();

        $this->assertDatabaseMissing('departments', ['name' => 'Unauthorized Dept']);

        // 2. Admin can open full Employee Show page and override Ghufran's view_attendance to 'all'
        $this->actingAs($admin)
            ->get("/employees/{$ghufranEmp->id}?tab=permissions")
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('HR/Employees/Show'));

        $this->actingAs($admin)
            ->post("/employees/{$ghufranEmp->id}/permissions", [
                'permission_id' => $pViewAtt->id,
                'scope' => 'all',
            ])
            ->assertRedirect();

        $this->assertTrue($ghufran->fresh()->customised_permissions);
        $this->assertSame('all', PermissionScope::permission($ghufran->fresh(), 'view_attendance'));

        // 3. Admin resets Ghufran's permissions -> reverts back to 'owned' from Employee role!
        $this->actingAs($admin)
            ->post("/employees/{$ghufranEmp->id}/permissions/reset")
            ->assertRedirect();

        $this->assertFalse($ghufran->fresh()->customised_permissions);
        $this->assertSame('owned', PermissionScope::permission($ghufran->fresh(), 'view_attendance'));
    }
}
