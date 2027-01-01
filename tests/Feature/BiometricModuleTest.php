<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricSyncHistory;
use App\Modules\HR\Biometric\Models\EmployeeBiometricMapping;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class BiometricModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $employee;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        $dept = Department::create(['name' => 'Operations']);
        $desig = Designation::create(['name' => 'Executive']);

        $this->admin = User::factory()->create(['name' => 'Admin HR', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->employee = User::factory()->create(['name' => 'Staff Member', 'status' => 'active', 'is_employee' => true]);
        $this->employee->assignRole($empRole);
        Employee::create(['user_id' => $this->employee->id, 'employee_code' => 'EMP-02', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        foreach ([$this->admin, $this->employee] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_biometric_devices_mappings_and_sync_history_crud(): void
    {
        $this->actingAs($this->admin)->post('/biometric/devices', [
            'name' => 'Karachi HQ Terminal',
            'serial_number' => 'SYZ8241200977',
            'ip_address' => '192.168.1.201',
            'location' => 'Karachi HQ',
            'purpose' => 'attendance',
            'is_active' => true,
        ])->assertSessionHasNoErrors();

        $device = BiometricDevice::firstOrFail();

        $this->actingAs($this->admin)->post('/biometric/mappings', [
            'user_id' => $this->employee->id,
            'biometric_user_id' => '104',
            'biometric_device_id' => $device->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(1, EmployeeBiometricMapping::where('user_id', $this->employee->id)->count());

        $this->actingAs($this->admin)->post("/biometric/devices/{$device->id}/sync")
            ->assertSessionHasNoErrors();

        $this->assertSame(1, BiometricSyncHistory::where('biometric_device_id', $device->id)->count());

        $this->actingAs($this->admin)->get('/biometric')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('HR/Biometric/Index')
                ->has('devices', 1)
                ->has('mappings', 1)
                ->has('syncHistories', 1)
            );
    }
}
