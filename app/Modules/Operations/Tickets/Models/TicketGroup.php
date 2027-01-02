<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketGroup extends Model
{
    protected $fillable = ['company_id', 'group_name'];
}
