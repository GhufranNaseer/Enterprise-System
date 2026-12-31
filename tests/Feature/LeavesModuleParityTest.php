<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveAttachment;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LeavesModuleParityTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $manager;
    private User $subordinate;
    private User $inactiveUser;
    private LeaveType $casualType;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $perms = [
            'view_employees',
            'view_leave',
            'add_leave',
            'edit_leave',
            'delete_leave',
            'approve_or_reject_leaves',
            'delete_approve_leaves',
            'manage_leave_setting',
        ];
        foreach ($perms as $permName) {
            Permission::create([
                'name' => $permName,
                'display_name' => ucwords(str_replace('_', ' ', $permName)),
                'guard_name' => 'web',
            ]);
        }

        // Default Employee role scopes: view_leave = owned, add_leave = owned, edit_leave = owned, delete_leave = owned, approve_or_reject_leaves = none
        foreach (['view_leave' => 'owned', 'add_leave' => 'owned', 'edit_leave' => 'owned', 'delete_leave' => 'owned', 'approve_or_reject_leaves' => 'none'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create([
                'role_id' => $empRole->id,
                'permission_id' => $perm->id,
                'scope' => $scope,
            ]);
        }

        $dept = Department::create(['name' => 'Engineering']);
        $desig = Designation::create(['name' => 'Developer']);

        $this->admin = User::factory()->create([
            'name' => 'Admin User',
            'status' => 'active',
            'is_employee' => true,
        ]);
        $this->admin->assignRole($adminRole);
        Employee::create([
            'user_id' => $this->admin->id,
            'employee_code' => 'EMP-001',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->manager = User::factory()->create([
            'name' => 'Team Manager',
            'status' => 'active',
            'is_employee' => true,
        ]);
        $this->manager->assignRole($empRole);
        Employee::create([
            'user_id' => $this->manager->id,
            'employee_code' => 'EMP-010',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->subordinate = User::factory()->create([
            'name' => 'Direct Subordinate',
            'status' => 'active',
            'is_employee' => true,
        ]);
        $this->subordinate->assignRole($empRole);
        Employee::create([
            'user_id' => $this->subordinate->id,
            'employee_code' => 'EMP-011',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'reporting_manager_id' => $this->manager->id,
            'joining_date' => '2025-01-01',
        ]);

        $this->inactiveUser = User::factory()->create([
            'name' => 'Former Employee',
            'status' => 'inactive',
            'is_employee' => true,
        ]);
        $this->inactiveUser->assignRole($empRole);
        Employee::create([
            'user_id' => $this->inactiveUser->id,
            'employee_code' => 'EMP-099',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2024-01-01',
        ]);

        LeaveSetting::create([
            'manager_permission' => 'pre-approve',
            'leaves_start_from' => 'year_start',
            'year_starts_from' => 7,
        ]);

        $this->casualType = LeaveType::create([
            'name' => 'Casual Leave',
            'badge_code' => 'CL',
            'color' => '#16813D',
            'annual_quota' => 10,
            'paid' => true,
            'show_counter_on_create' => true,
        ]);

        foreach ([$this->admin, $this->manager, $this->subordinate] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
            EmployeeLeaveQuota::create([
                'user_id' => $u->id,
                'leave_type_id' => $this->casualType->id,
                'allocated_days' => 10,
                'quota_overridden' => false,
            ]);
        }
    }

    public function test_employees_index_defaults_to_active_status_filter_and_supports_all_filter(): void
    {
        // 1. Default /employees request must default filters.status = 'active' and exclude inactive employees
        $resDefault = $this->actingAs($this->admin)->get('/employees');
        $resDefault->assertOk();
        $resDefault->assertInertia(fn (Assert $page) => $page
            ->component('HR/Employees/Index')
            ->where('filters.status', 'active')
            ->where('employees.total', 3)
        );

        // 2. Explicit ?status=all includes the inactive employee too (4 total)
        $resAll = $this->actingAs($this->admin)->get('/employees?status=all');
        $resAll->assertOk();
        $resAll->assertInertia(fn (Assert $page) => $page
            ->component('HR/Employees/Index')
            ->where('filters.status', 'all')
            ->where('employees.total', 4)
        );
    }

    public function test_multi_day_leave_groups_by_token_supports_attachments_and_related_breakdown(): void
    {
        Storage::fake('public');

        $file = UploadedFile::fake()->create('medical-note.pdf', 120, 'application/pdf');

        // Apply a 3-day multi-day leave with attachment
        $res = $this->actingAs($this->subordinate)->post('/leaves', [
            'user_id' => $this->subordinate->id,
            'leave_type_id' => $this->casualType->id,
            'duration' => 'multiple',
            'multi_start_date' => '2026-08-10',
            'multi_end_date' => '2026-08-12',
            'reason' => 'Family travel across 3 days',
            'uploads' => [$file],
        ]);
        $res->assertRedirect();

        // 3 individual daily rows created sharing one group_token
        $rows = Leave::where('user_id', $this->subordinate->id)->orderBy('leave_date')->get();
        $this->assertCount(3, $rows);
        $token = $rows->first()->group_token;
        $this->assertNotEmpty($token);
        $this->assertTrue($rows->every(fn (Leave $l) => $l->group_token === $token && $l->paid === true));

        // Attachment saved on representative row and downloadable
        $attachment = LeaveAttachment::firstOrFail();
        $this->assertSame('medical-note.pdf', $attachment->filename);
        $downloadRes = $this->actingAs($this->admin)->get("/leaves/attachments/{$attachment->id}/download");
        $downloadRes->assertOk();

        // /leaves index groups the 3 rows into 1 grouped request row with stats.total = 1 & stats.pending = 1
        $indexRes = $this->actingAs($this->admin)->get('/leaves');
        $indexRes->assertOk();
        $indexRes->assertInertia(fn (Assert $page) => $page
            ->component('HR/Leaves/Index')
            ->where('stats.total', 1)
            ->where('stats.pending', 1)
            ->has('leaves.data', 1)
            ->where('leaves.data.0.is_multiple', true)
            ->where('leaves.data.0.multiple_count', 3)
            ->where('leaves.data.0.paid', true)
            ->has('leaves.data.0.attachments', 1)
        );

        // /leaves/related/{groupToken} returns all 3 individual days
        $relatedRes = $this->actingAs($this->admin)->getJson("/leaves/related/{$token}");
        $relatedRes->assertOk()
            ->assertJsonPath('pending_count', 3)
            ->assertJsonCount(3, 'items');
    }

    public function test_reporting_manager_can_see_and_pre_approve_direct_report_leave_before_admin_final_approval(): void
    {
        $leave = Leave::create([
            'user_id' => $this->subordinate->id,
            'leave_type_id' => $this->casualType->id,
            'duration' => 'single',
            'leave_date' => '2026-09-15',
            'reason' => 'Personal appointment',
            'status' => 'pending',
            'paid' => true,
            'added_by' => $this->subordinate->id,
        ]);

        // 1. Direct manager sees subordinate's leave with can_pre_approve = true and can_approve = false (under pre-approve setting)
        $mgrIndex = $this->actingAs($this->manager)->get('/leaves?reporting_team=1');
        $mgrIndex->assertOk();
        $mgrIndex->assertInertia(fn (Assert $page) => $page
            ->where('reportingTeamCount', 1)
            ->has('leaves.data', 1)
            ->where('leaves.data.0.id', $leave->id)
            ->where('leaves.data.0.can_pre_approve', true)
            ->where('leaves.data.0.can_approve', false)
        );

        // 2. Manager cannot bypass pre-approve to directly final-approve when manager_permission = 'pre-approve'
        $forbiddenApprove = $this->actingAs($this->manager)->post("/leaves/{$leave->id}/approve");
        $forbiddenApprove->assertForbidden();

        // 3. Manager pre-approves successfully
        $preApproveRes = $this->actingAs($this->manager)->post("/leaves/{$leave->id}/pre-approve", ['scope' => 'single']);
        $preApproveRes->assertRedirect();
        $this->assertSame('pre-approve', $leave->fresh()->manager_status_permission);
        $this->assertSame('pending', $leave->fresh()->status);

        // 4. Admin sees pre-approved status and performs final approval
        $finalApprove = $this->actingAs($this->admin)->post("/leaves/{$leave->id}/approve", [
            'reason' => 'Final HR approval granted',
            'scope' => 'single',
        ]);
        $finalApprove->assertRedirect();
        $this->assertSame('approved', $leave->fresh()->status);
        $this->assertSame($this->admin->id, (int) $leave->fresh()->approved_by);
    }
}
