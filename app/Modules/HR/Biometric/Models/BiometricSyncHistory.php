<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricSyncHistory extends Model
{
    protected $table = 'biometric_sync_histories';

    protected $fillable = [
        'biometric_device_id',
        'device_sn',
        'records_fetched',
        'records_processed',
        'records_failed',
        'status',
        'notes',
    ];

    public function device(): BelongsTo
    {
        return $this->belongsTo(BiometricDevice::class, 'biometric_device_id');
    }
}
