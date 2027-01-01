<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use App\Modules\Core\Settings\Models\NotificationSetting;
use App\Modules\Core\Settings\Models\SmtpSetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class NotificationsAndSmtpTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $manager;
    private User $employee;
    private Shift $eveningShift;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::create(['name' => 'admin', 'display_name' => 'App Administrator', 'guard_name' => 'web']);
        $empRole = Role::create(['name' => 'employee', 'display_name' => 'Employee', 'guard_name' => 'web']);

        foreach (['manage_company_setting', 'manage_attendance_setting', 'add_notice', 'view_notice', 'manage_employee_shifts', 'view_shift_roster'] as $pName) {
            Permission::create(['name' => $pName, 'display_name' => ucwords(str_replace('_', ' ', $pName)), 'guard_name' => 'web']);
        }

        foreach (['manage_company_setting' => 'none', 'view_notice' => 'all', 'manage_employee_shifts' => 'none', 'view_shift_roster' => 'owned'] as $pName => $scope) {
            $perm = Permission::where('name', $pName)->firstOrFail();
            RolePermissionScope::create(['role_id' => $empRole->id, 'permission_id' => $perm->id, 'scope' => $scope]);
        }

        $dept = Department::create(['name' => 'IT']);
        $desig = Designation::create(['name' => 'Developer']);

        $this->eveningShift = Shift::create([
            'name' => 'Evening Shift',
            'short_code' => 'ES',
            'color' => '#9333ea',
            'office_start_time' => '14:00:00',
            'office_end_time' => '22:00:00',
            'late_mark_duration' => 30,
            'clockin_in_day' => 1,
            'office_open_days' => [1, 2, 3, 4, 5],
        ]);

        $this->admin = User::factory()->create(['name' => 'Admin HR', 'status' => 'active', 'is_employee' => true]);
        $this->admin->assignRole($adminRole);
        Employee::create(['user_id' => $this->admin->id, 'employee_code' => 'EMP-01', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->manager = User::factory()->create(['name' => 'Lead Manager', 'status' => 'active', 'is_employee' => true]);
        $this->manager->assignRole($empRole);
        Employee::create(['user_id' => $this->manager->id, 'employee_code' => 'EMP-02', 'department_id' => $dept->id, 'designation_id' => $desig->id, 'joining_date' => '2025-01-01']);

        $this->employee = User::factory()->create(['name' => 'Dev Staff', 'status' => 'active', 'is_employee' => true]);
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

    public function test_smtp_and_notification_settings_save_and_dispatch_in_app_bell_notifications(): void
    {
        // 1. Admin saves SMTP & Notification channel settings
        $this->actingAs($this->admin)->post('/settings/smtp', [
            'mail_driver' => 'log',
            'mail_host' => 'smtp.mailtrap.io',
            'mail_port' => '587',
            'mail_from_name' => 'Badar Expo ERP',
            'mail_from_email' => 'erp@badarexpo.com',
            'mail_encryption' => 'tls',
            'verified' => false,
        ])->assertSessionHasNoErrors();

        $this->assertSame('smtp.mailtrap.io', SmtpSetting::firstOrFail()->mail_host);

        $this->actingAs($this->admin)->post('/settings/notifications', [
            'events' => [
                ['slug' => 'new-notice', 'setting_name' => 'New Notice', 'send_email' => true, 'send_push' => true],
                ['slug' => 'shift-change-request', 'setting_name' => 'Shift Change', 'send_email' => true, 'send_push' => true],
            ],
        ])->assertSessionHasNoErrors();

        $this->assertTrue((bool) NotificationSetting::where('slug', 'new-notice')->firstOrFail()->send_push);

        // 2. Admin publishes a notice -> employee receives in-app bell notification
        $this->actingAs($this->admin)->post('/notices', [
            'heading' => 'Office Maintenance',
            'description' => 'Server maintenance tonight.',
        ])->assertSessionHasNoErrors();

        $this->assertSame(1, $this->employee->fresh()->unreadNotifications()->count());

        // 3. Employee submits shift change -> manager receives notification
        $this->actingAs($this->employee)->post('/shifts/change-requests', [
            'date' => '2026-11-25',
            'requested_shift_id' => $this->eveningShift->id,
            'reason' => 'Personal appointment',
        ])->assertSessionHasNoErrors();

        $this->assertSame(2, $this->manager->fresh()->unreadNotifications()->count()); // 1 notice + 1 shift request

        // 4. Employee marks all notifications as read
        $this->actingAs($this->employee)->post('/notifications/read-all')->assertSessionHasNoErrors();
        $this->assertSame(0, $this->employee->fresh()->unreadNotifications()->count());
    }
}
