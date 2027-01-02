<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketCustomForm extends Model
{
    protected $fillable = [
        'company_id', 'custom_fields_id', 'field_display_name', 'field_name',
        'field_type', 'field_order', 'status', 'required',
    ];

    protected $casts = ['required' => 'boolean'];
}
