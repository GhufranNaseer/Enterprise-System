<?php

namespace App\Modules\HR\Shifts\Models;

use Illuminate\Database\Eloquent\Model;

class Shift extends Model
{
    protected $fillable = [
        'name',
        'short_code',
        'color',
        'office_start_time',
        'office_end_time',
        'halfday_mark_time',
        'late_mark_duration',
        'clockin_in_day',
        'early_clock_in',
        'office_open_days',
    ];

    protected function casts(): array
    {
        return [
            'office_open_days' => 'array',
            'late_mark_duration' => 'integer',
            'clockin_in_day' => 'integer',
            'early_clock_in' => 'integer',
        ];
    }
}
