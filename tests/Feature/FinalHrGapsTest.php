<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class FinalHrGapsTest extends TestCase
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

        $shift = Shift::create([
            'name' => 'General Shift',
            'short_code' => 'GS',
            'color' => '#2563eb',
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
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
            'office_open_days' => [1, 2, 3, 4, 5, 6],
            'default_shift_id' => $shift->id,
        ]);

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

    public function test_company_logo_upload_and_live_biometric_webhook_punch(): void
    {
        Storage::fake('public');

        $this->actingAs($this->admin)->post('/settings/company', [
            'company_name' => 'Badar Expo Solutions',
            'timezone' => 'Asia/Karachi',
            'date_format' => 'd-m-Y',
            'time_format' => 'h:i a',
            'currency_code' => 'PKR',
            'currency_symbol' => 'Rs.',
            'logo' => UploadedFile::fake()->image('logo.png', 200, 200),
        ])->assertSessionHasNoErrors();

        $company = CompanySetting::firstOrFail();
        $this->assertNotNull($company->logo);
        Storage::disk('public')->assertExists($company->logo);

        // Live Biometric Clock-In & Clock-Out
        $this->actingAs($this->admin)->postJson('/attendance/biometric/punch', [
            'device_sn' => 'SYZ8241200977',
            'employee_code' => 'EMP-02',
            'punch_time' => '2026-11-18 09:10:00',
            'state' => 'in',
        ])->assertCreated()->assertJsonPath('status', 'clocked_in');

        $this->actingAs($this->admin)->postJson('/attendance/biometric/punch', [
            'device_sn' => 'SYZ8241200977',
            'employee_code' => 'EMP-02',
            'punch_time' => '2026-11-18 17:35:00',
            'state' => 'out',
        ])->assertOk()->assertJsonPath('status', 'clocked_out');

        $att = Attendance::where('user_id', $this->employee->id)->firstOrFail();
        $this->assertSame('biometric', $att->source);
        $this->assertNotNull($att->clock_out_time);
    }
}
