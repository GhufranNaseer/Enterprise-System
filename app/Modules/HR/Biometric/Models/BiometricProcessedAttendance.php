<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricProcessedAttendance extends Model
{
    protected $fillable = [
        'biometric_raw_log_id',
        'attendance_id',
        'processed_by',
        'processing_duration',
    ];

    public function rawLog(): BelongsTo
    {
        return $this->belongsTo(BiometricRawLog::class, 'biometric_raw_log_id');
    }
}
