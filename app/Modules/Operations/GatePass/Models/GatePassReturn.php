<?php

namespace App\Modules\Operations\GatePass\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class GatePassReturn extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'company_id', 'return_number', 'parent_gatepass_id', 'parent_gatepass_number',
        'returned_at', 'received_by', 'remarks',
    ];

    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function itemReturns(): HasMany
    {
        return $this->hasMany(GatePassItemReturn::class, 'return_id');
    }
}
