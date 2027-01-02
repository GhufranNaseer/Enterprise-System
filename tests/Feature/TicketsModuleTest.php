<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Operations\Tickets\Models\Ticket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class TicketsModuleTest extends TestCase
{
    use RefreshDatabase;

    public function test_tickets_crud_replies_quick_action_and_rbac(): void
    {
        $user = User::factory()->create(['status' => 'active']);
        $role = Role::findOrCreate('Super Admin', 'web');
        foreach (['view_tickets', 'add_tickets', 'edit_tickets', 'delete_tickets', 'manage_ticket_setting', 'send_ticket_reminder'] as $perm) {
            Permission::findOrCreate($perm, 'web');
            $role->givePermissionTo($perm);
        }
        $user->assignRole($role);

        $unprivileged = User::factory()->create(['status' => 'active']);
        $this->actingAs($unprivileged)->post('/tickets', [
            'subject' => 'Blocked',
            'description' => 'Should fail',
            'priority' => 'low',
        ])->assertForbidden();

        $group = \App\Modules\Operations\Tickets\Models\TicketGroup::create(['group_name' => 'IT Support']);

        // Validation: missing user_id or group_id must fail
        $this->actingAs($user)->post('/tickets', [
            'subject' => 'Missing Group',
            'description' => 'Should fail validation',
            'priority' => 'high',
        ])->assertSessionHasErrors(['user_id', 'group_id']);

        // Create Ticket
        $this->actingAs($user)->post('/tickets', [
            'subject' => 'Printer Not Working',
            'description' => 'Office printer offline',
            'priority' => 'high',
            'user_id' => $user->id,
            'group_id' => $group->id,
            'agent_id' => $user->id,
        ])->assertRedirect();

        $ticket = Ticket::where('subject', 'Printer Not Working')->firstOrFail();

        // Post Reply
        $this->actingAs($user)->post("/tickets/{$ticket->id}/replies", [
            'message' => 'Checking printer cable now.',
        ])->assertRedirect();

        $this->assertDatabaseHas('ticket_replies', [
            'ticket_id' => $ticket->id,
            'message' => 'Checking printer cable now.',
        ]);

        // Update Meta & Quick Action
        $this->actingAs($user)->post("/tickets/{$ticket->id}/update-meta", [
            'status' => 'resolved',
            'priority' => 'urgent',
        ])->assertRedirect();

        $this->actingAs($user)->post('/tickets/quick-action', [
            'ids' => [$ticket->id],
            'action' => 'closed',
        ])->assertRedirect();

        $this->assertDatabaseHas('tickets', ['id' => $ticket->id, 'status' => 'closed']);

        // Render Index, Show, Settings
        $this->actingAs($user)->get('/tickets')->assertOk();
        $this->actingAs($user)->get("/tickets/{$ticket->id}")->assertOk();
        $this->actingAs($user)->get('/tickets/settings')->assertOk();
    }
}
