<?php

namespace App\Modules\Operations\Tickets\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketFile extends Model
{
    protected $fillable = [
        'user_id',
        'ticket_reply_id',
        'filename',
        'description',
        'google_url',
        'hashname',
        'size',
        'dropbox_link',
        'external_link',
        'external_link_name',
    ];

    public function reply(): BelongsTo
    {
        return $this->belongsTo(TicketReply::class, 'ticket_reply_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
