<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class HrMvpTest extends TestCase
{
    private function actingAsAdmin(): self
    {
        $user = User::where('status', 'active')->where('is_employee', true)->firstOrFail();
        return $this->actingAs($user);
    }

    public function test_hr_routes_render_successfully(): void
    {
        $this->actingAsAdmin();
        foreach (['/employees', '/departments', '/designations', '/attendance', '/leaves', '/shifts', '/holidays', '/roles-permissions'] as $url) {
            $this->get($url)->assertOk();
        }
    }

    public function test_dashboard_tabs_and_ranges_render_live_data(): void
    {
        $this->actingAsAdmin();
        foreach (['overview', 'hr', 'my-space'] as $tab) {
            foreach (['7d', '30d', '90d', '6m'] as $range) {
                $this->get("/dashboard?tab={$tab}&range={$range}")->assertOk();
            }
        }
    }

    public function test_hr_exports_and_employee_profile_endpoint(): void
    {
        $this->actingAsAdmin();
        $this->get('/employees/export')->assertOk();
        $this->get('/leaves/export')->assertOk();

        $emp = Employee::firstOrFail();
        $this->get("/employees/{$emp->id}")->assertOk();
        $this->getJson("/employees/{$emp->id}/profile")
            ->assertOk()
            ->assertJsonStructure(['documents', 'contacts', 'quotas', 'recent_leaves']);
    }

    public function test_migrated_hr_counts_and_zero_orphans(): void
    {
        $this->assertSame(19, DB::table('departments')->count());
        $this->assertSame(79, DB::table('designations')->count());
        $this->assertGreaterThanOrEqual(103, DB::table('employees')->count());
        $this->assertSame(9374, DB::table('attendances')->count());
        $this->assertSame(1322, DB::table('leaves')->count());
        $this->assertSame(412, DB::table('employee_leave_quotas')->count());
        $this->assertSame(39, DB::table('holidays')->count());
        $this->assertSame(2, DB::table('shifts')->count());

        $orphanLeaves = DB::table('leaves')
            ->leftJoin('users', 'users.id', '=', 'leaves.user_id')
            ->whereNull('users.id')
            ->count();
        $this->assertSame(0, $orphanLeaves);
    }

    public function test_hidden_quota_counter_flag_is_respected(): void
    {
        $hiddenType = LeaveType::find(8);
        $this->assertNotNull($hiddenType);
        $this->assertFalse($hiddenType->show_counter_on_create);

        $emp = Employee::first();
        $this->assertNotNull($emp);

        $this->actingAsAdmin();
        $response = $this->getJson("/leaves/quotas/{$emp->user_id}")->assertOk();
        $quotas = collect($response->json('quotas'));

        $hidden = $quotas->firstWhere('leave_type_id', 8);
        if ($hidden) {
            $this->assertFalse($hidden['show_counter_on_create']);
            $this->assertNull($hidden['allocated']);
            $this->assertNull($hidden['used']);
            $this->assertNull($hidden['remaining']);
        }
    }

    public function test_leave_cannot_be_applied_on_holiday(): void
    {
        $emp = Employee::firstOrFail();
        $holiday = Holiday::firstOrFail();

        $this->actingAsAdmin();
        $this->post('/leaves', [
            'user_id' => $emp->user_id,
            'leave_type_id' => 3,
            'duration' => 'single',
            'leave_date' => $holiday->date->format('Y-m-d'),
            'reason' => 'Holiday validation test',
        ])->assertSessionHasErrors('leave_date');
    }

    public function test_leave_approve_and_reject_workflow_roundtrip(): void
    {
        $emp = Employee::firstOrFail();
        $date = '2027-06-15';

        $leave = Leave::create([
            'user_id' => $emp->user_id,
            'leave_type_id' => 3,
            'duration' => 'single',
            'leave_date' => $date,
            'reason' => 'Automated workflow test',
            'status' => 'pending',
            'paid' => true,
        ]);

        $this->actingAsAdmin();
        try {
            $this->post("/leaves/{$leave->id}/approve", ['reason' => 'Looks good'])->assertRedirect();
            $this->assertSame('approved', $leave->refresh()->status);
            $this->assertSame('Looks good', $leave->approve_reason);

            $this->post("/leaves/{$leave->id}/reject", ['reason' => 'Coverage needed'])->assertRedirect();
            $this->assertSame('rejected', $leave->refresh()->status);
            $this->assertSame('Coverage needed', $leave->reject_reason);
        } finally {
            $leave->delete();
        }
    }
}
