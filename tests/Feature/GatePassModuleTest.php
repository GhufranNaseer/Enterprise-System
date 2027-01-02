<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Operations\GatePass\Models\GatePassRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class GatePassModuleTest extends TestCase
{
    use RefreshDatabase;

    public function test_gate_pass_workflow_approvals_returns_and_rbac(): void
    {
        $user = User::factory()->create(['status' => 'active']);
        $role = Role::findOrCreate('Super Admin', 'web');
        foreach (['view_gate_pass', 'add_gate_pass', 'edit_gate_pass', 'delete_gate_pass', 'approve_gate_pass', 'authorize_gate_pass', 'verify_gate_pass', 'view_gate_pass_reports'] as $perm) {
            Permission::findOrCreate($perm, 'web');
            $role->givePermissionTo($perm);
        }
        $user->assignRole($role);

        $unprivileged = User::factory()->create(['status' => 'active']);
        $this->actingAs($unprivileged)->post('/gate-pass', [
            'request_date' => '2027-01-02',
            'type' => 'out',
            'return_type' => 'returnable',
            'purpose' => 'Blocked',
            'items' => [['item_name' => 'Laptop', 'quantity' => 1]],
        ])->assertForbidden();

        // Create Gate Pass
        $this->actingAs($user)->post('/gate-pass', [
            'request_date' => '2027-01-02',
            'type' => 'out',
            'return_type' => 'returnable',
            'purpose' => 'Printer repair',
            'items' => [['item_name' => 'HP LaserJet', 'quantity' => 2]],
        ])->assertRedirect();

        $gp = GatePassRequest::where('purpose', 'Printer repair')->firstOrFail();
        $this->assertEquals('pending_hod', $gp->status);

        // Multi-stage approval: HOD -> Store -> Security
        $this->actingAs($user)->post("/gate-pass/{$gp->id}/approve", ['remarks' => 'OK'])->assertRedirect();
        $this->assertEquals('pending_store', $gp->fresh()->status);

        $this->actingAs($user)->post("/gate-pass/{$gp->id}/authorize", ['remarks' => 'Allowed'])->assertRedirect();
        $this->assertEquals('pending_security', $gp->fresh()->status);

        $this->actingAs($user)->post("/gate-pass/{$gp->id}/verify", ['remarks' => 'Dispatched'])->assertRedirect();
        $this->assertEquals('open', $gp->fresh()->status);

        // Record Return
        $item = $gp->items()->firstOrFail();
        $this->actingAs($user)->post("/gate-pass/{$gp->id}/return", [
            'items' => [['id' => $item->id, 'quantity' => 2]],
        ])->assertRedirect();
        $this->assertEquals('completed', $gp->fresh()->status);

        // Render pages
        $this->actingAs($user)->get('/gate-pass')->assertOk();
        $this->actingAs($user)->get("/gate-pass/{$gp->id}")->assertOk();
        $this->actingAs($user)->get("/gate-pass/{$gp->id}/print")->assertOk();
        $this->actingAs($user)->get('/gate-pass/reports')->assertOk();
    }
}
