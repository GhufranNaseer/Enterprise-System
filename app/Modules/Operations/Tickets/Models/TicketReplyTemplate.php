<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketReplyTemplate extends Model
{
    protected $fillable = ['company_id', 'reply_heading', 'reply_text'];
}
