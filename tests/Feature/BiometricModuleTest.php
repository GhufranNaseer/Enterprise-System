<?php

namespace Tests\Feature;

use App\Modules\HR\Attendance\Models\Attendance;
use App\Models\User;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricDeviceHeartbeat;
use App\Modules\HR\Biometric\Models\BiometricProcessedAttendance;
use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Models\BiometricSyncHistory;
use App\Modules\HR\Biometric\Models\EmployeeBiometricMapping;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class BiometricModuleTest extends TestCase
{
    use RefreshDatabase;

    public function test_biometric_devices_mappings_webhook_and_rbac(): void
    {
        $user = User::factory()->create(['status' => 'active']);
        $role = \Spatie\Permission\Models\Role::findOrCreate('Super Admin', 'web');
        foreach ([
            'view_biometric_dashboard',
            'manage_biometric_devices',
            'manage_biometric_mappings',
            'reprocess_biometric_logs',
            'view_biometric_history',
        ] as $perm) {
            Permission::findOrCreate($perm, 'web');
            $role->givePermissionTo($perm);
        }
        $user->assignRole($role);

        $unprivileged = User::factory()->create(['status' => 'active']);
        $this->actingAs($unprivileged)->post('/biometric/devices', [
            'name' => 'Blocked',
            'serial_number' => 'BLK-1',
        ])->assertForbidden();

        // 1. Store Device
        $this->actingAs($user)
            ->post('/biometric/devices', [
                'name' => 'Main Gate ZKTeco',
                'serial_number' => 'ZK-TEST-999',
                'ip_address' => '192.168.1.201',
                'location' => 'Main Entrance',
                'is_active' => true,
            ])
            ->assertRedirect();

        $device = BiometricDevice::where('serial_number', 'ZK-TEST-999')->firstOrFail();

        // 2. Store Mapping
        $this->actingAs($user)
            ->post('/biometric/mappings', [
                'user_id' => $user->id,
                'biometric_user_id' => '101',
                'biometric_device_id' => $device->id,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('employee_biometric_mappings', [
            'user_id' => $user->id,
            'biometric_user_id' => '101',
        ]);

        // 3. Webhook Push -> RawLog + Heartbeat + Attendance + ProcessedAttendance
        $this->postJson('/api/biometric/webhook', [
            'device_sn' => 'ZK-TEST-999',
            'biometric_user_id' => '101',
            'punch_time' => '2027-01-02 09:05:00',
            'state' => 'check_in',
        ])->assertCreated()->assertJson(['success' => true, 'processed' => true]);

        $this->assertDatabaseHas('biometric_device_heartbeats', [
            'biometric_device_id' => $device->id,
        ]);
        $this->assertDatabaseHas('biometric_raw_logs', [
            'device_sn' => 'ZK-TEST-999',
            'biometric_user_id' => '101',
            'status' => 'processed',
        ]);
        $this->assertDatabaseHas('attendances', [
            'user_id' => $user->id,
            'clock_in_ip' => 'biometric:ZK-TEST-999',
        ]);
        $this->assertGreaterThanOrEqual(1, BiometricProcessedAttendance::count());

        // 4. Test Connection & Purge Empty History
        $this->actingAs($user)->post("/biometric/devices/{$device->id}/test-connection")->assertRedirect();
        BiometricSyncHistory::create([
            'biometric_device_id' => $device->id,
            'device_sn' => $device->serial_number,
            'records_fetched' => 0,
            'records_processed' => 0,
            'records_failed' => 0,
            'status' => 'completed',
        ]);
        $this->actingAs($user)->post('/biometric/history/purge-empty')->assertRedirect();

        // 5. Render /biometric
        $this->actingAs($user)
            ->get('/biometric')
            ->assertOk();
    }
}
