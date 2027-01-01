<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Models\EmployeeDocument;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Leaves\Services\LeaveEligibilityService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class EmployeeLifecycleHierarchyTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $staff;
    private Department $rootDept;
    private Designation $rootDesig;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $perms = [
            'view_employees', 'add_employees', 'edit_employees', 'delete_employees',
            'view_department', 'add_department', 'edit_department', 'delete_department',
            'view_designation', 'add_designation', 'edit_designation', 'delete_designation',
            'view_documents', 'add_documents', 'edit_documents', 'delete_documents',
            'manage_emergency_contact',
        ];
        foreach ($perms as $pName) {
            Permission::create([
                'name' => $pName,
                'display_name' => ucwords(str_replace('_', ' ', $pName)),
                'guard_name' => 'web',
            ]);
        }

        foreach ([
            'view_employees' => 'owned',
            'add_employees' => 'none',
            'edit_employees' => 'none',
            'delete_employees' => 'none',
            'view_documents' => 'owned',
            'add_documents' => 'owned',
            'edit_documents' => 'none',
            'delete_documents' => 'none',
        ] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create([
                'role_id' => $empRole->id,
                'permission_id' => $perm->id,
                'scope' => $scope,
            ]);
        }

        $this->rootDept = Department::create(['name' => 'Technology']);
        $this->rootDesig = Designation::create(['name' => 'Director']);

        $this->admin = User::factory()->create(['name' => 'Admin Director', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create([
            'user_id' => $this->admin->id,
            'employee_code' => 'EMP-001',
            'department_id' => $this->rootDept->id,
            'designation_id' => $this->rootDesig->id,
            'joining_date' => '2024-01-01',
        ]);

        $this->staff = User::factory()->create(['name' => 'Junior Dev', 'status' => 'active', 'is_employee' => true]);
        $this->staff->assignRole($empRole);
        Employee::create([
            'user_id' => $this->staff->id,
            'employee_code' => 'EMP-002',
            'department_id' => $this->rootDept->id,
            'designation_id' => $this->rootDesig->id,
            'joining_date' => '2026-01-01',
        ]);

        foreach ([$this->admin, $this->staff] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_department_and_designation_hierarchy_and_cycle_prevention(): void
    {
        // Create child department under rootDept
        $this->actingAs($this->admin)->post('/departments', [
            'name' => 'Software Engineering',
            'parent_id' => $this->rootDept->id,
        ])->assertSessionHasNoErrors();

        $childDept = Department::where('name', 'Software Engineering')->firstOrFail();
        $this->assertSame($this->rootDept->id, (int) $childDept->parent_id);

        // Reject ancestor cycle: rootDept cannot set childDept as its parent_id
        $this->actingAs($this->admin)->put("/departments/{$this->rootDept->id}", [
            'name' => 'Technology',
            'parent_id' => $childDept->id,
        ])->assertSessionHasErrors('parent_id');

        // Create child designation under rootDesig and verify cycle prevention
        $this->actingAs($this->admin)->post('/designations', [
            'name' => 'Engineering Manager',
            'parent_id' => $this->rootDesig->id,
        ])->assertSessionHasNoErrors();

        $childDesig = Designation::where('name', 'Engineering Manager')->firstOrFail();
        $this->assertSame($this->rootDesig->id, (int) $childDesig->parent_id);

        $this->actingAs($this->admin)->put("/designations/{$this->rootDesig->id}", [
            'name' => 'Director',
            'parent_id' => $childDesig->id,
        ])->assertSessionHasErrors('parent_id');
    }

    public function test_employee_lifecycle_dates_wire_into_leave_eligibility_and_deactivation(): void
    {
        $res = $this->actingAs($this->admin)->post('/employees', [
            'employee_code' => 'EMP-505',
            'name' => 'Probation Hire',
            'email' => 'probation.hire@badarexpo.com',
            'password' => 'Password@123',
            'department_id' => $this->rootDept->id,
            'designation_id' => $this->rootDesig->id,
            'gender' => 'male',
            'joining_date' => '2026-10-01',
            'probation_end_date' => '2027-03-31',
            'notice_period_start_date' => '2027-06-01',
            'notice_period_end_date' => '2027-06-30',
            'role' => 'employee',
            'login_allowed' => true,
            'email_notifications' => true,
        ]);
        $res->assertRedirect();
        $res->assertSessionHasNoErrors();

        $hireUser = User::where('email', 'probation.hire@badarexpo.com')->with('employee')->firstOrFail();
        $this->assertSame('2027-03-31', $hireUser->employee->probation_end_date?->format('Y-m-d'));

        $earnedLeave = LeaveType::create([
            'name' => 'Earned Leave',
            'color' => '#16a34a',
            'annual_quota' => 14,
            'paid' => true,
            'allowed_probation' => false,
            'allowed_notice' => false,
        ]);

        $eligibility = app(LeaveEligibilityService::class);
        // During probation (2026-11-15 <= 2027-03-31), employee is ineligible
        $this->assertFalse($eligibility->isEligible($earnedLeave, $hireUser, [], Carbon::parse('2026-11-15')));
        // After probation & before notice period (2027-04-15), employee is eligible
        $this->assertTrue($eligibility->isEligible($earnedLeave, $hireUser, [], Carbon::parse('2027-04-15')));
        // During notice period (2027-06-10 >= 2027-06-01), employee is ineligible
        $this->assertFalse($eligibility->isEligible($earnedLeave, $hireUser, [], Carbon::parse('2027-06-10')));

        // Deactivate employee via DELETE /employees/{employee}
        $this->actingAs($this->admin)->delete("/employees/{$hireUser->employee->id}")
            ->assertSessionHasNoErrors();

        $this->assertSame('inactive', $hireUser->fresh()->status);
        $this->assertFalse((bool) $hireUser->fresh()->login_allowed);
        $this->assertNotNull($hireUser->employee->fresh()->last_date);
    }

    public function test_employee_documents_edit_download_rbac_and_csv_import(): void
    {
        Storage::fake('public');
        $staffEmp = Employee::where('user_id', $this->staff->id)->firstOrFail();

        // Staff has add_documents = owned -> can upload own document
        $this->actingAs($this->staff)->post("/employees/{$staffEmp->id}/documents", [
            'name' => 'CNIC Copy',
            'file' => UploadedFile::fake()->create('cnic.pdf', 120, 'application/pdf'),
        ])->assertSessionHasNoErrors();

        $doc = EmployeeDocument::where('user_id', $this->staff->id)->firstOrFail();

        // Staff has edit_documents = none -> receives 403 on update
        $this->actingAs($this->staff)->put("/employees/{$staffEmp->id}/documents/{$doc->id}", [
            'name' => 'Tampered Name',
        ])->assertForbidden();

        // Admin updates document title & downloads file
        $this->actingAs($this->admin)->put("/employees/{$staffEmp->id}/documents/{$doc->id}", [
            'name' => 'Verified CNIC Front & Back',
        ])->assertSessionHasNoErrors();

        $this->assertSame('Verified CNIC Front & Back', $doc->fresh()->name);

        $this->actingAs($this->admin)->get("/employees/{$staffEmp->id}/documents/{$doc->id}/download")
            ->assertOk();

        // CSV Template & CSV Import
        $this->actingAs($this->admin)->get('/employees/import-template')->assertOk();

        $csvContent = implode("\n", [
            'employee_code,name,email,mobile,gender,department,designation,joining_date,employment_type,marital_status',
            'EMP-701,Imported Ayesha,ayesha.import@badarexpo.com,03009876543,female,Exhibitions,Project Coordinator,2026-09-01,full_time,unmarried',
            'EMP-702,Imported Bilal,bilal.import@badarexpo.com,03001112233,male,Exhibitions,Event Executive,2026-09-15,full_time,married',
        ]);

        $csvFile = UploadedFile::fake()->createWithContent('employees.csv', $csvContent);

        $this->actingAs($this->admin)->post('/employees/import', [
            'file' => $csvFile,
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('users', ['email' => 'ayesha.import@badarexpo.com']);
        $this->assertDatabaseHas('users', ['email' => 'bilal.import@badarexpo.com']);
        $this->assertDatabaseHas('departments', ['name' => 'Exhibitions']);
    }
}
