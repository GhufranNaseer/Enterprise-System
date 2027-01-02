<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketChannel extends Model
{
    protected $fillable = ['company_id', 'channel_name'];
}
