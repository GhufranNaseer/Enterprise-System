<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketTagList extends Model
{
    protected $table = 'ticket_tag_list';
    protected $fillable = ['tag_name'];
}
