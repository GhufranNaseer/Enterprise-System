<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Holidays\Models\Holiday;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AttendanceTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $this->actingAs($user);

        return $user;
    }

    public function test_attendance_index_renders_summary_list_and_today_views(): void
    {
        $this->actingAsAdmin();

        $this->get('/attendance?view=summary')->assertOk();
        $this->get('/attendance?view=list')->assertOk();
        $this->get('/attendance?view=today')->assertOk();
    }

    public function test_can_mark_update_and_delete_attendance(): void
    {
        $user = $this->actingAsAdmin();

        $this->post('/attendance', [
            'user_id' => $user->id,
            'date' => '2026-12-10',
            'clock_in_time' => '09:00',
            'clock_out_time' => '18:00',
            'working_from' => 'office',
            'late' => false,
            'half_day' => false,
        ])->assertRedirect();

        $attendance = Attendance::where('user_id', $user->id)->first();
        $this->assertNotNull($attendance);
        $this->assertSame('office', $attendance->working_from);

        // Duplicate without overwrite fails
        $this->post('/attendance', [
            'user_id' => $user->id,
            'date' => '2026-12-10',
            'clock_in_time' => '09:15',
            'working_from' => 'home',
            'overwrite_attendance' => false,
        ])->assertSessionHasErrors('date');

        // Overwrite succeeds
        $this->post('/attendance', [
            'user_id' => $user->id,
            'date' => '2026-12-10',
            'clock_in_time' => '09:30',
            'clock_out_time' => '17:30',
            'working_from' => 'home',
            'late' => true,
            'overwrite_attendance' => true,
        ])->assertRedirect();

        $this->assertSame(1, Attendance::where('user_id', $user->id)->count());
        $updated = Attendance::where('user_id', $user->id)->first();
        $this->assertTrue($updated->late);
        $this->assertSame('home', $updated->working_from);

        // Update
        $this->put("/attendance/{$updated->id}", [
            'date' => '2026-12-10',
            'clock_in_time' => '09:00',
            'clock_out_time' => '13:00',
            'working_from' => 'office',
            'half_day' => true,
        ])->assertRedirect();

        $this->assertTrue($updated->fresh()->half_day);

        // Delete
        $this->delete("/attendance/{$updated->id}")->assertRedirect();
        $this->assertDatabaseMissing('attendances', ['id' => $updated->id]);
    }

    public function test_clock_out_must_be_after_clock_in(): void
    {
        $user = $this->actingAsAdmin();

        $this->post('/attendance', [
            'user_id' => $user->id,
            'date' => '2026-12-11',
            'clock_in_time' => '10:00',
            'clock_out_time' => '09:00',
            'working_from' => 'office',
        ])->assertSessionHasErrors('clock_out_time');
    }

    public function test_bulk_mark_skips_holidays(): void
    {
        $user = $this->actingAsAdmin();

        Holiday::create([
            'date' => '2026-12-15',
            'occasion' => 'Test Holiday',
        ]);

        $this->post('/attendance/bulk-mark', [
            'user_ids' => [$user->id],
            'start_date' => '2026-12-14',
            'end_date' => '2026-12-16',
            'clock_in_time' => '09:00',
            'clock_out_time' => '18:00',
            'working_from' => 'office',
        ])->assertRedirect();

        // 14th and 16th marked, 15th skipped
        $this->assertSame(2, Attendance::where('user_id', $user->id)->count());
    }

    public function test_can_export_attendance_csv(): void
    {
        $this->actingAsAdmin();

        $this->get('/attendance/export?month=12&year=2026')
            ->assertOk()
            ->assertDownload('attendance-2026-12.csv');
    }
}
