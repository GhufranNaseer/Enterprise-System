<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricDeviceHeartbeat extends Model
{
    protected $fillable = [
        'biometric_device_id',
        'last_seen',
        'device_time',
        'server_time',
        'latency',
        'user_count',
        'attendance_count',
        'payload',
    ];

    protected $casts = [
        'last_seen' => 'datetime',
        'device_time' => 'datetime',
        'server_time' => 'datetime',
        'payload' => 'array',
    ];

    public function device(): BelongsTo
    {
        return $this->belongsTo(BiometricDevice::class, 'biometric_device_id');
    }
}
