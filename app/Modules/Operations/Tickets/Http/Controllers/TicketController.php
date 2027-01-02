<?php

namespace App\Modules\Operations\Tickets\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\Operations\Tickets\Http\Requests\StoreTicketRequest;
use App\Modules\Operations\Tickets\Models\Ticket;
use App\Modules\Operations\Tickets\Models\TicketChannel;
use App\Modules\Operations\Tickets\Models\TicketGroup;
use App\Modules\Operations\Tickets\Models\TicketReply;
use App\Modules\Operations\Tickets\Models\TicketReplyTemplate;
use App\Modules\Operations\Tickets\Models\TicketType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class TicketController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', 'hide_closed');
        $priority = (string) $request->input('priority', 'all');
        $agentId = (string) $request->input('agent_id', 'all');
        $groupId = (string) $request->input('group_id', 'all');
        $typeId = (string) $request->input('type_id', 'all');
        $channelId = (string) $request->input('channel_id', 'all');
        $dateFrom = (string) $request->input('date_from', '');
        $dateTo = (string) $request->input('date_to', '');

        $user = $request->user();
        $scope = method_exists($user, 'getPermissionScope') ? $user->getPermissionScope('view_tickets') : 'all';

        $query = Ticket::query()
            ->with(['requester:id,name,email,image', 'agent:id,name', 'type:id,type', 'channel:id,channel_name', 'group:id,group_name'])
            ->withCount('replies')
            ->orderByDesc('id');

        if ($scope === 'added') {
            $query->where('added_by', $user->id);
        } elseif ($scope === 'owned') {
            $query->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('agent_id', $user->id));
        } elseif ($scope === 'both') {
            $query->where(fn ($q) => $q->where('added_by', $user->id)->orWhere('user_id', $user->id)->orWhere('agent_id', $user->id));
        } elseif ($scope === 'none') {
            $query->whereRaw('1 = 0');
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('subject', 'like', "%{$search}%")
                  ->orWhere('ticket_number', 'like', "%{$search}%")
                  ->orWhereHas('requester', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }
        if ($status === 'hide_closed') {
            $query->whereNotIn('status', ['closed', 'resolved']);
        } elseif ($status !== 'all' && $status !== '') {
            $query->where('status', $status);
        }
        if ($priority !== 'all' && $priority !== '') {
            $query->where('priority', $priority);
        }
        if ($agentId !== 'all' && $agentId !== '') {
            $query->where('agent_id', $agentId);
        }
        if ($groupId !== 'all' && $groupId !== '') {
            $query->where('group_id', $groupId);
        }
        if ($typeId !== 'all' && $typeId !== '') {
            $query->where('type_id', $typeId);
        }
        if ($channelId !== 'all' && $channelId !== '') {
            $query->where('channel_id', $channelId);
        }
        if ($dateFrom !== '') {
            $query->whereDate('created_at', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $tickets = $query->paginate(25)->withQueryString();

        $kpis = [
            'total' => Ticket::count(),
            'open' => Ticket::where('status', 'open')->count(),
            'pending' => Ticket::where('status', 'pending')->count(),
            'resolved' => Ticket::where('status', 'resolved')->count(),
            'closed' => Ticket::where('status', 'closed')->count(),
            'cc' => Ticket::whereNotNull('cc_users')->count(),
        ];

        $user = $request->user();

        return Inertia::render('Operations/Tickets/Index', [
            'tickets' => $tickets,
            'kpis' => $kpis,
            'filters' => compact('search', 'status', 'priority', 'agentId', 'groupId', 'typeId', 'channelId', 'dateFrom', 'dateTo'),
            'can' => [
                'add' => $user->can('add_tickets'),
                'edit' => $user->can('edit_tickets'),
                'delete' => $user->can('delete_tickets'),
                'settings' => $user->can('manage_ticket_setting'),
                'reminder' => $user->can('send_ticket_reminder'),
            ],
            'options' => fn () => [
                'employees' => User::where('status', 'active')->select('id', 'name', 'email', 'image')->orderBy('name')->get(),
                'types' => TicketType::orderBy('type')->get(['id', 'type']),
                'channels' => TicketChannel::orderBy('channel_name')->get(['id', 'channel_name']),
                'groups' => TicketGroup::orderBy('group_name')->get(['id', 'group_name']),
            ],
        ]);
    }

    public function store(StoreTicketRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $ticket = Ticket::create([
            'hash' => Str::random(16),
            'ticket_number' => 'TKT-' . strtoupper(Str::random(6)),
            'user_id' => $data['user_id'] ?? $request->user()->id,
            'subject' => $data['subject'],
            'status' => 'open',
            'priority' => $data['priority'],
            'agent_id' => $data['agent_id'] ?? null,
            'cc_users' => $data['cc_users'] ?? null,
            'agent_assigned_by' => !empty($data['agent_id']) ? $request->user()->id : null,
            'type_id' => $data['type_id'] ?? null,
            'channel_id' => $data['channel_id'] ?? null,
            'group_id' => $data['group_id'] ?? null,
            'added_by' => $request->user()->id,
        ]);

        $reply = TicketReply::create([
            'ticket_id' => $ticket->id,
            'user_id' => $request->user()->id,
            'message' => $data['description'],
        ]);

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('ticket-files', 'public');
            \App\Modules\Operations\Tickets\Models\TicketFile::create([
                'user_id' => $request->user()->id,
                'ticket_reply_id' => $reply->id,
                'filename' => $file->getClientOriginalName(),
                'hashname' => $path,
                'size' => (string) $file->getSize(),
            ]);
        }

        if (!empty($data['tags'])) {
            foreach (array_filter(array_map('trim', explode(',', $data['tags']))) as $tagName) {
                $tag = \App\Modules\Operations\Tickets\Models\TicketTagList::firstOrCreate(['tag_name' => $tagName]);
                \App\Modules\Operations\Tickets\Models\TicketTag::firstOrCreate(['ticket_id' => $ticket->id, 'tag_id' => $tag->id]);
            }
        }

        if ($ticket->agent_id && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                [$ticket->agent_id],
                'New Ticket Assigned',
                "Ticket {$ticket->ticket_number}: {$ticket->subject}",
                "/tickets/{$ticket->id}"
            );
        }

        if ($ticket->user_id && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                [$ticket->user_id],
                'Ticket Received',
                "Your ticket {$ticket->ticket_number} ({$ticket->subject}) has been received.",
                "/tickets/{$ticket->id}"
            );
        }

        if (!empty($ticket->cc_users) && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                array_map('intval', $ticket->cc_users),
                'Added as CC on Ticket',
                "You were CC'd on {$ticket->ticket_number}: {$ticket->subject}",
                "/tickets/{$ticket->id}"
            );
        }

        return back()->with('success', "Ticket {$ticket->ticket_number} created.");
    }

    public function show(Request $request, int $id): Response
    {
        $ticket = Ticket::with([
            'requester:id,name,email,image',
            'agent:id,name,email',
            'type:id,type',
            'channel:id,channel_name',
            'group:id,group_name',
            'tags',
            'replies.user:id,name,email',
            'replies.files',
        ])->findOrFail($id);

        $user = $request->user();

        $ccUsersList = !empty($ticket->cc_users)
            ? User::whereIn('id', $ticket->cc_users)->select('id', 'name', 'email', 'image')->get()
            : collect();

        return Inertia::render('Operations/Tickets/Show', [
            'ticket' => $ticket,
            'ccUsersList' => $ccUsersList,
            'can' => [
                'edit' => $user->can('edit_tickets'),
                'delete' => $user->can('delete_tickets'),
                'reminder' => $user->can('send_ticket_reminder'),
            ],
            'options' => fn () => [
                'employees' => User::where('status', 'active')->select('id', 'name', 'email', 'image')->orderBy('name')->get(),
                'types' => TicketType::orderBy('type')->get(['id', 'type']),
                'channels' => TicketChannel::orderBy('channel_name')->get(['id', 'channel_name']),
                'groups' => TicketGroup::orderBy('group_name')->get(['id', 'group_name']),
                'templates' => TicketReplyTemplate::orderBy('reply_heading')->get(['id', 'reply_heading', 'reply_text']),
            ],
        ]);
    }

    public function updateOtherData(Request $request, int $id): RedirectResponse
    {
        $ticket = Ticket::findOrFail($id);
        $data = $request->validate([
            'status' => 'sometimes|in:open,pending,resolved,closed',
            'priority' => 'sometimes|in:low,medium,high,urgent',
            'agent_id' => 'nullable|exists:users,id',
            'cc_users' => 'nullable|array',
            'group_id' => 'nullable|exists:ticket_groups,id',
            'type_id' => 'nullable|exists:ticket_types,id',
            'channel_id' => 'nullable|exists:ticket_channels,id',
        ]);

        if (($data['status'] ?? null) === 'closed' && $ticket->status !== 'closed') {
            $restricted = (bool) \Illuminate\Support\Facades\DB::table('company_settings')->value('ticket_closing_restriction');
            $u = $request->user();
            if ($restricted && !$u->hasRole(['Super Admin', 'Admin']) && (int) $u->id !== (int) $ticket->agent_assigned_by && (int) $u->id !== (int) $ticket->added_by) {
                abort(403, 'Only the ticket creator or assigner can close this ticket.');
            }
            $data['close_date'] = now();
        }
        $data['last_updated_by'] = $request->user()->id;

        $oldAgent = $ticket->agent_id;
        $ticket->update($data);

        if (!empty($data['agent_id']) && (int) $data['agent_id'] !== (int) $oldAgent && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                [(int) $data['agent_id']],
                'Ticket Assigned',
                "You were assigned to ticket {$ticket->ticket_number}: {$ticket->subject}",
                "/tickets/{$ticket->id}"
            );
        }

        return back()->with('success', 'Ticket updated.');
    }

    public function destroy(int $id): RedirectResponse
    {
        Ticket::findOrFail($id)->delete();
        return redirect('/tickets')->with('success', 'Ticket deleted.');
    }

    public function applyQuickAction(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'ids' => 'required|array|min:1',
            'action' => 'required|in:open,pending,resolved,closed,delete',
        ]);

        if ($data['action'] === 'delete') {
            Ticket::whereIn('id', $data['ids'])->delete();
            return back()->with('success', 'Selected tickets deleted.');
        }

        Ticket::whereIn('id', $data['ids'])->update([
            'status' => $data['action'],
            'close_date' => $data['action'] === 'closed' ? now() : null,
        ]);

        return back()->with('success', 'Bulk status updated.');
    }

    public function reminder(int $id): RedirectResponse
    {
        $ticket = Ticket::findOrFail($id);
        $ticket->update(['last_reminded_at' => now()]);
        if ($ticket->agent_id && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers(
                [$ticket->agent_id],
                'Ticket Reminder',
                "Reminder for ticket {$ticket->ticket_number}: {$ticket->subject}",
                "/tickets/{$ticket->id}"
            );
        }
        return back()->with('success', 'Reminder sent to assigned agent.');
    }

    public function export()
    {
        $tickets = Ticket::with(['requester:id,name', 'agent:id,name', 'type:id,type', 'channel:id,channel_name'])
            ->orderByDesc('id')
            ->limit(2000)
            ->get();

        return response()->streamDownload(function () use ($tickets) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Ticket #', 'Subject', 'Requester', 'Agent', 'Priority', 'Status', 'Type', 'Channel', 'Requested On']);
            foreach ($tickets as $t) {
                fputcsv($out, [
                    $t->ticket_number,
                    $t->subject,
                    $t->requester?->name ?? '-',
                    $t->agent?->name ?? 'Unassigned',
                    $t->priority,
                    $t->status,
                    $t->type?->type ?? '-',
                    $t->channel?->channel_name ?? '-',
                    $t->created_at?->format('Y-m-d H:i'),
                ]);
            }
            fclose($out);
        }, 'tickets-' . now()->format('Y-m-d') . '.csv');
    }

    public function addTag(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['tag_name' => 'required|string|max:50']);
        $tag = \App\Modules\Operations\Tickets\Models\TicketTagList::firstOrCreate(['tag_name' => trim($data['tag_name'])]);
        \App\Modules\Operations\Tickets\Models\TicketTag::firstOrCreate(['ticket_id' => $id, 'tag_id' => $tag->id]);
        return back()->with('success', 'Tag added.');
    }

    public function removeTag(int $id, int $tagId): RedirectResponse
    {
        \App\Modules\Operations\Tickets\Models\TicketTag::where('ticket_id', $id)->where('tag_id', $tagId)->delete();
        return back()->with('success', 'Tag removed.');
    }

    public function publicForm(): Response
    {
        $fields = \App\Modules\Operations\Tickets\Models\TicketCustomForm::where('status', 'active')
            ->orderBy('field_order')
            ->get();
        return Inertia::render('Operations/Tickets/PublicForm', ['fields' => $fields]);
    }

    public function storePublicForm(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'subject' => 'required|string|max:255',
            'description' => 'required|string',
        ]);

        $ticket = Ticket::create([
            'hash' => Str::random(16),
            'ticket_number' => 'TKT-' . strtoupper(Str::random(6)),
            'user_id' => $request->user()?->id,
            'subject' => $data['subject'],
            'status' => 'open',
            'priority' => 'medium',
        ]);

        TicketReply::create([
            'ticket_id' => $ticket->id,
            'user_id' => $request->user()?->id,
            'message' => $data['description'],
        ]);

        return back()->with('success', 'Ticket submitted.');
    }
}
