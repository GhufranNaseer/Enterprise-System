<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricErrorLog extends Model
{
    protected $fillable = [
        'biometric_raw_log_id',
        'error_type',
        'error_message',
        'payload',
        'resolved_at',
    ];

    protected $casts = [
        'payload' => 'array',
        'resolved_at' => 'datetime',
    ];

    public function rawLog(): BelongsTo
    {
        return $this->belongsTo(BiometricRawLog::class, 'biometric_raw_log_id');
    }
}
