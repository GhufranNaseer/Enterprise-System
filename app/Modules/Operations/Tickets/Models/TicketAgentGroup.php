<?php

namespace App\Modules\Operations\Tickets\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketAgentGroup extends Model
{
    protected $fillable = ['company_id', 'agent_id', 'group_id', 'status', 'added_by', 'last_updated_by'];

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(TicketGroup::class, 'group_id');
    }
}
