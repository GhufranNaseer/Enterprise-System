<?php

namespace App\Modules\HR\Biometric\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BiometricRawLog extends Model
{
    protected $table = 'biometric_raw_logs';

    protected $fillable = [
        'device_sn',
        'biometric_user_id',
        'user_id',
        'punch_time',
        'state',
        'status',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'punch_time' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
