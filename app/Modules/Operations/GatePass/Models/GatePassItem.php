<?php

namespace App\Modules\Operations\GatePass\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GatePassItem extends Model
{
    protected $fillable = [
        'gate_pass_request_id', 'product_id', 'item_name', 'quantity',
        'returned_quantity', 'settled_quantity', 'unit', 'serial_number',
        'asset_tag', 'condition', 'remarks',
    ];

    public function request(): BelongsTo
    {
        return $this->belongsTo(GatePassRequest::class, 'gate_pass_request_id');
    }
}
