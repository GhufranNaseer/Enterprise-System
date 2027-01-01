<?php

namespace App\Modules\HR\Biometric\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeBiometricMapping extends Model
{
    protected $table = 'employee_biometric_mappings';

    protected $fillable = [
        'user_id',
        'biometric_device_id',
        'biometric_user_id',
        'device_sn',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(BiometricDevice::class, 'biometric_device_id');
    }
}
