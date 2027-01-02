<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketTag extends Model
{
    protected $fillable = ['ticket_id', 'tag_id'];

    public function tag(): BelongsTo
    {
        return $this->belongsTo(TicketTagList::class, 'tag_id');
    }
}
