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
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class HrCronsAndSettingsWiringTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $activeStaff;
    private User $exitedStaff;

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
            'office_open_days' => [0, 1, 2, 3, 4, 5, 6],
        ]);

        AttendanceSetting::create([
            'office_start_time' => '09:00:00',
            'office_end_time' => '17:30:00',
            'late_mark_duration' => 30,
            'late_mark_count_deduction' => 3,
            'half_day_count_deduction' => 2,
            'clockin_in_day' => 1,
            'auto_clock_in' => true,
            'auto_clock_in_location' => 'office',
            'alert_after_status' => true,
            'alert_after' => 15,
            'week_start_from' => '1',
            'office_open_days' => [0, 1, 2, 3, 4, 5, 6],
            'default_shift_id' => $shift->id,
        ]);

        CompanySetting::create([
            'company_name' => 'Badar Expo',
            'timezone' => 'Asia/Karachi',
            'date_format' => 'Y-m-d',
            'time_format' => 'H:i',
            'currency_code' => 'PKR',
            'currency_symbol' => 'Rs.',
        ]);

        $this->admin = User::factory()->create(['name' => 'Admin HR', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->activeStaff = User::factory()->create(['name' => 'Active Staff', 'status' => 'active', 'is_employee' => true]);
        $this->activeStaff->assignRole($empRole);
        Employee::create(['user_id' => $this->activeStaff->id, 'employee_code' => 'EMP-02', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->exitedStaff = User::factory()->create(['name' => 'Exited Staff', 'status' => 'active', 'is_employee' => true, 'login_allowed' => true]);
        $this->exitedStaff->assignRole($empRole);
        Employee::create([
            'user_id' => $this->exitedStaff->id,
            'employee_code' => 'EMP-03',
            'department_id' => $dept->id,
            'designation_id' => $desig->id,
            'joining_date' => '2025-01-01',
            'last_date' => Carbon::now('Asia/Karachi')->subDay()->toDateString(),
        ]);

        foreach ([$this->admin, $this->activeStaff, $this->exitedStaff] as $u) {
            PermissionScope::resetUserToRoleDefaults($u);
        }
    }

    public function test_scheduled_hr_commands_and_company_date_format_wiring(): void
    {
        // 1. Deactivate exited employees whose last_date <= today
        $this->artisan('hr:deactivate-exited-employees')->assertExitCode(0);
        $this->assertSame('inactive', $this->exitedStaff->fresh()->status);
        $this->assertFalse((bool) $this->exitedStaff->fresh()->login_allowed);
        $this->assertSame('active', $this->activeStaff->fresh()->status);

        // 2. Auto clock-in active employees
        $this->artisan('hr:auto-clock-in')->assertExitCode(0);
        $this->assertSame(1, Attendance::where('user_id', $this->activeStaff->id)->where('source', 'auto_clock_in')->count());

        // 3. Monthly attendance report notification to admins
        $this->artisan('hr:send-monthly-attendance-report')->assertExitCode(0);
        $this->assertSame(1, $this->admin->fresh()->unreadNotifications()->count());

        // 4. Attendance reminder command runs cleanly
        $this->artisan('hr:send-attendance-reminder')->assertExitCode(0);

        // 5. Holidays respects company_settings.date_format (Y-m-d)
        Holiday::create(['date' => '2027-08-14', 'occasion' => 'Independence Day', 'holiday_type' => 'Gazetted']);
        $this->actingAs($this->admin)->get('/holidays?year=2027')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('holidays.0.date_label', '2027-08-14')
            );

        // 6. QR Clock-In blocks when qr_code is false and succeeds when qr_code is true
        $setting = AttendanceSetting::first();
        $setting->update(['qr_code' => false]);
        $this->actingAs($this->admin)->get('/attendance/qr-clock-in')
            ->assertRedirect('/attendance')
            ->assertSessionHasErrors(['qr_code']);

        Attendance::where('user_id', $this->admin->id)->delete();
        $setting->update(['qr_code' => true, 'employee_clock_in_out' => true]);
        $this->actingAs($this->admin)->get('/attendance/qr-clock-in')
            ->assertRedirect('/attendance')
            ->assertSessionHasNoErrors();
    }
}
