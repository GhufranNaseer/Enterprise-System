<?php

namespace App\Modules\HR\Attendance\Models;

use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceSetting extends Model
{
    protected $fillable = [
        'office_start_time',
        'office_end_time',
        'halfday_mark_time',
        'late_mark_duration',
        'late_mark_count_deduction',
        'half_day_count_deduction',
        'clockin_in_day',
        'employee_clock_in_out',
        'show_clock_in_button',
        'office_open_days',
        'default_shift_id',
    ];

    protected function casts(): array
    {
        return [
            'office_open_days' => 'array',
            'employee_clock_in_out' => 'boolean',
            'show_clock_in_button' => 'boolean',
        ];
    }

    public function defaultShift(): BelongsTo
    {
        return $this->belongsTo(Shift::class, 'default_shift_id');
    }
}
