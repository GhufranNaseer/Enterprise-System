<?php

namespace App\Modules\HR\Biometric\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BiometricDevice extends Model
{
    protected $table = 'biometric_devices';

    protected $fillable = [
        'name',
        'serial_number',
        'ip_address',
        'location',
        'purpose',
        'is_active',
        'last_heartbeat_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_heartbeat_at' => 'datetime',
        ];
    }

    public function mappings(): HasMany
    {
        return $this->hasMany(EmployeeBiometricMapping::class, 'biometric_device_id');
    }

    public function syncHistories(): HasMany
    {
        return $this->hasMany(BiometricSyncHistory::class, 'biometric_device_id');
    }
}
