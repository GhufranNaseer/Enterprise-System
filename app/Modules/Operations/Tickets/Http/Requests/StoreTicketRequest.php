<?php

namespace App\Modules\Operations\Tickets\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subject' => 'required|string|max:255',
            'description' => ['required', 'string', function ($attribute, $value, $fail) {
                if (trim(strip_tags((string) $value)) === '') {
                    $fail('The description field is required.');
                }
            }],
            'priority' => 'required|in:low,medium,high,urgent',
            'requester_type' => 'nullable|in:client,employee',
            'user_id' => 'nullable|exists:users,id',
            'agent_id' => 'nullable|exists:users,id',
            'cc_users' => 'nullable|array',
            'type_id' => 'nullable|exists:ticket_types,id',
            'channel_id' => 'nullable|exists:ticket_channels,id',
            'group_id' => 'nullable|exists:ticket_groups,id',
            'tags' => 'nullable|string|max:255',
            'file' => 'nullable|file|max:10240',
        ];
    }
}
