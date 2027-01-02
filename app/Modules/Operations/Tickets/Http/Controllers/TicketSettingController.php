<?php

namespace App\Modules\Operations\Tickets\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Operations\Tickets\Models\TicketAgentGroup;
use App\Modules\Operations\Tickets\Models\TicketChannel;
use App\Modules\Operations\Tickets\Models\TicketCustomForm;
use App\Modules\Operations\Tickets\Models\TicketEmailSetting;
use App\Modules\Operations\Tickets\Models\TicketGroup;
use App\Modules\Operations\Tickets\Models\TicketReplyTemplate;
use App\Modules\Operations\Tickets\Models\TicketType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TicketSettingController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Operations/Tickets/Settings', [
            'types' => TicketType::orderBy('type')->get(),
            'channels' => TicketChannel::orderBy('channel_name')->get(),
            'groups' => TicketGroup::orderBy('group_name')->get(),
            'agents' => TicketAgentGroup::with(['agent:id,name,email', 'group:id,group_name'])->orderByDesc('id')->get(),
            'templates' => TicketReplyTemplate::orderBy('reply_heading')->get(),
            'emailSetting' => TicketEmailSetting::first(),
            'customForms' => TicketCustomForm::orderBy('field_order')->get(),
            'ticketClosingRestriction' => (bool) \Illuminate\Support\Facades\DB::table('company_settings')->value('ticket_closing_restriction'),
            'employees' => fn () => User::where('status', 'active')->select('id', 'name', 'email')->orderBy('name')->get(),
        ]);
    }

    public function storeType(Request $request): RedirectResponse
    {
        $data = $request->validate(['type' => 'required|string|max:100']);
        TicketType::create($data);
        return back()->with('success', 'Ticket type added.');
    }

    public function updateType(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['type' => 'required|string|max:100']);
        TicketType::findOrFail($id)->update($data);
        return back()->with('success', 'Ticket type updated.');
    }

    public function destroyType(int $id): RedirectResponse
    {
        TicketType::findOrFail($id)->delete();
        return back()->with('success', 'Ticket type deleted.');
    }

    public function storeChannel(Request $request): RedirectResponse
    {
        $data = $request->validate(['channel_name' => 'required|string|max:100']);
        TicketChannel::create($data);
        return back()->with('success', 'Ticket channel added.');
    }

    public function updateChannel(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['channel_name' => 'required|string|max:100']);
        TicketChannel::findOrFail($id)->update($data);
        return back()->with('success', 'Ticket channel updated.');
    }

    public function destroyChannel(int $id): RedirectResponse
    {
        TicketChannel::findOrFail($id)->delete();
        return back()->with('success', 'Ticket channel deleted.');
    }

    public function storeGroup(Request $request): RedirectResponse
    {
        $data = $request->validate(['group_name' => 'required|string|max:100']);
        TicketGroup::create($data);
        return back()->with('success', 'Ticket group added.');
    }

    public function updateGroup(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['group_name' => 'required|string|max:100']);
        TicketGroup::findOrFail($id)->update($data);
        return back()->with('success', 'Ticket group updated.');
    }

    public function destroyGroup(int $id): RedirectResponse
    {
        TicketGroup::findOrFail($id)->delete();
        return back()->with('success', 'Ticket group deleted.');
    }

    public function storeAgent(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'agent_id' => 'required|exists:users,id',
            'group_id' => 'nullable|exists:ticket_groups,id',
        ]);
        TicketAgentGroup::create([
            'agent_id' => $data['agent_id'],
            'group_id' => $data['group_id'] ?? null,
            'status' => 'enabled',
            'added_by' => $request->user()->id,
        ]);
        return back()->with('success', 'Ticket agent assigned.');
    }

    public function destroyAgent(int $id): RedirectResponse
    {
        TicketAgentGroup::findOrFail($id)->delete();
        return back()->with('success', 'Ticket agent removed.');
    }

    public function toggleAgentStatus(int $id): RedirectResponse
    {
        $agent = TicketAgentGroup::findOrFail($id);
        $agent->update(['status' => $agent->status === 'enabled' ? 'disabled' : 'enabled']);
        return back()->with('success', 'Agent status updated.');
    }

    public function storeTemplate(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'reply_heading' => 'required|string|max:150',
            'reply_text' => 'required|string',
        ]);
        TicketReplyTemplate::create($data);
        return back()->with('success', 'Reply template saved.');
    }

    public function updateTemplate(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate([
            'reply_heading' => 'required|string|max:150',
            'reply_text' => 'required|string',
        ]);
        TicketReplyTemplate::findOrFail($id)->update($data);
        return back()->with('success', 'Reply template updated.');
    }

    public function destroyTemplate(int $id): RedirectResponse
    {
        TicketReplyTemplate::findOrFail($id)->delete();
        return back()->with('success', 'Reply template deleted.');
    }

    public function updateEmailSetting(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'mail_username' => 'nullable|string|max:150',
            'mail_from_name' => 'nullable|string|max:150',
            'mail_from_email' => 'nullable|email|max:150',
            'imap_host' => 'nullable|string|max:150',
            'imap_port' => 'nullable|string|max:20',
            'imap_encryption' => 'nullable|string|max:20',
            'sync_interval' => 'nullable|integer|min:1|max:1440',
            'status' => 'boolean',
        ]);

        $setting = TicketEmailSetting::first();
        if ($setting) {
            $setting->update($data);
        } else {
            TicketEmailSetting::create($data);
        }
        return back()->with('success', 'Ticket email settings saved.');
    }

    public function toggleCustomForm(int $id): RedirectResponse
    {
        $form = TicketCustomForm::findOrFail($id);
        $form->update(['status' => $form->status === 'active' ? 'inactive' : 'active']);
        return back()->with('success', 'Custom form field updated.');
    }

    public function sortCustomForms(Request $request): RedirectResponse
    {
        $data = $request->validate(['ids' => 'required|array']);
        foreach ($data['ids'] as $index => $id) {
            TicketCustomForm::where('id', $id)->update(['field_order' => $index + 1]);
        }
        return back()->with('success', 'Custom form order updated.');
    }

    public function updateGeneral(Request $request): RedirectResponse
    {
        $data = $request->validate(['ticket_closing_restriction' => 'required|boolean']);
        \Illuminate\Support\Facades\DB::table('company_settings')->update([
            'ticket_closing_restriction' => $data['ticket_closing_restriction'],
        ]);
        return back()->with('success', 'General ticket settings updated.');
    }
}
