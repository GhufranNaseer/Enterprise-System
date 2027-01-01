<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricCommand extends Model
{
    protected $fillable = [
        'biometric_device_id',
        'command',
        'payload',
        'status',
        'sent_at',
        'executed_at',
        'response',
    ];

    protected $casts = [
        'payload' => 'array',
        'response' => 'array',
        'sent_at' => 'datetime',
        'executed_at' => 'datetime',
    ];

    public function device(): BelongsTo
    {
        return $this->belongsTo(BiometricDevice::class, 'biometric_device_id');
    }
}
