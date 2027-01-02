<?php

namespace App\Modules\Operations\GatePass\Models;

use Illuminate\Database\Eloquent\Model;

class GatePassItemReturn extends Model
{
    protected $fillable = [
        'return_id', 'gate_pass_request_id', 'gate_pass_item_id', 'inventory_return_id',
        'user_id', 'quantity', 'type', 'status', 'remarks', 'settlement_note',
    ];
}
