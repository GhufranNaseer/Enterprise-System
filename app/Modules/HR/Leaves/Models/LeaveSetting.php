<?php

namespace App\Modules\HR\Leaves\Models;

use Illuminate\Database\Eloquent\Model;

class LeaveSetting extends Model
{
    protected $fillable = [
        'manager_permission',
        'leaves_start_from',
        'year_starts_from',
    ];

    protected function casts(): array
    {
        return [
            'year_starts_from' => 'integer',
        ];
    }
}
