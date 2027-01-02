<?php

namespace App\Modules\Operations\GatePass\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GatePassApprovalLog extends Model
{
    protected $fillable = ['gate_pass_request_id', 'user_id', 'action', 'remarks', 'ip_address'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
