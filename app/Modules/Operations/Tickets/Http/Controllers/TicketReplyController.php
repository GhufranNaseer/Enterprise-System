<?php

namespace App\Modules\Operations\Tickets\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\Operations\Tickets\Models\Ticket;
use App\Modules\Operations\Tickets\Models\TicketFile;
use App\Modules\Operations\Tickets\Models\TicketReply;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class TicketReplyController extends Controller
{
    public function store(Request $request, int $ticketId): RedirectResponse
    {
        $ticket = Ticket::findOrFail($ticketId);
        $data = $request->validate([
            'message' => 'required|string',
            'status' => 'nullable|in:open,pending,resolved,closed',
            'file' => 'nullable|file|max:10240',
        ]);

        if (!empty($data['status'])) {
            $ticket->update([
                'status' => $data['status'],
                'close_date' => $data['status'] === 'closed' ? now() : null,
            ]);
        }

        $reply = TicketReply::create([
            'ticket_id' => $ticket->id,
            'user_id' => $request->user()->id,
            'message' => $data['message'],
        ]);

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('ticket-files', 'public');
            TicketFile::create([
                'user_id' => $request->user()->id,
                'ticket_reply_id' => $reply->id,
                'filename' => $file->getClientOriginalName(),
                'hashname' => $path,
                'size' => (string) $file->getSize(),
            ]);
        }

        $ccIds = is_array($ticket->cc_users) ? $ticket->cc_users : [];
        $recipients = array_filter(array_unique(array_merge([$ticket->user_id, $ticket->agent_id], $ccIds)), fn ($id) => $id && (int) $id !== (int) $request->user()->id);
        if (!empty($recipients) && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                array_values($recipients),
                'New Ticket Reply',
                "New reply on {$ticket->ticket_number}: {$ticket->subject}",
                "/tickets/{$ticket->id}"
            );
        }

        if (preg_match_all('/@([A-Za-z0-9_.\-]+)/', $data['message'], $matches) && class_exists(SystemNotificationService::class)) {
            $mentionedIds = \App\Models\User::whereIn('name', $matches[1])->pluck('id')->all();
            if (!empty($mentionedIds)) {
                app(SystemNotificationService::class)->notifyUsers(
                    $mentionedIds,
                    'Mentioned in Ticket',
                    "You were mentioned on {$ticket->ticket_number}: {$ticket->subject}",
                    "/tickets/{$ticket->id}"
                );
            }
        }

        return back()->with('success', 'Reply posted.');
    }

    public function destroy(int $id): RedirectResponse
    {
        TicketReply::findOrFail($id)->delete();
        return back()->with('success', 'Reply deleted.');
    }
}
