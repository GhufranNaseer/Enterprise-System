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
        'qr_code',
        'auto_clock_in',
        'auto_clock_in_location',
        'save_current_location',
        'ip_check',
        'ip_address',
        'radius_check',
        'radius',
        'week_start_from',
        'allow_shift_change',
        'alert_after_status',
        'alert_after',
        'monthly_report',
        'monthly_report_roles',
        'selected_report_employees',
        'office_open_days',
        'default_shift_id',
    ];

    protected function casts(): array
    {
        return [
            'office_open_days' => 'array',
            'ip_address' => 'array',
            'monthly_report' => 'boolean',
            'monthly_report_roles' => 'array',
            'selected_report_employees' => 'array',
            'employee_clock_in_out' => 'boolean',
            'show_clock_in_button' => 'boolean',
            'qr_code' => 'boolean',
            'auto_clock_in' => 'boolean',
            'save_current_location' => 'boolean',
            'ip_check' => 'boolean',
            'radius_check' => 'boolean',
            'allow_shift_change' => 'boolean',
            'alert_after_status' => 'boolean',
            'late_mark_duration' => 'integer',
            'late_mark_count_deduction' => 'integer',
            'half_day_count_deduction' => 'integer',
            'clockin_in_day' => 'integer',
            'radius' => 'integer',
            'alert_after' => 'integer',
        ];
    }

    public function defaultShift(): BelongsTo
    {
        return $this->belongsTo(Shift::class, 'default_shift_id');
    }
}
