<?php

namespace App\Modules\Core\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Permission\Models\Permission;

class PermissionModule extends Model
{
    protected $table = 'permission_modules';

    protected $fillable = [
        'id',
        'module_name',
        'display_name',
        'description',
        'sort_order',
    ];

    public function permissions(): HasMany
    {
        return $this->hasMany(Permission::class, 'module_id')
            ->where('is_custom', false)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function customPermissions(): HasMany
    {
        return $this->hasMany(Permission::class, 'module_id')
            ->where('is_custom', true)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function allPermissions(): HasMany
    {
        return $this->hasMany(Permission::class, 'module_id')
            ->orderBy('is_custom')
            ->orderBy('sort_order')
            ->orderBy('id');
    }
}
