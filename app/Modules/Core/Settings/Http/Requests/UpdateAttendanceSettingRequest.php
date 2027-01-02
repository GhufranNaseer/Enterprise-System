<?php

namespace App\Modules\Core\Settings\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();
        return PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'office_start_time' => ['required', 'string', 'max:10'],
            'office_end_time' => ['required', 'string', 'max:10'],
            'halfday_mark_time' => ['nullable', 'string', 'max:10'],
            'late_mark_duration' => ['required', 'integer', 'min:0', 'max:240'],
            'late_mark_count_deduction' => ['required', 'integer', 'min:1', 'max:31'],
            'half_day_count_deduction' => ['required', 'integer', 'min:1', 'max:31'],
            'clockin_in_day' => ['required', 'integer', 'min:1', 'max:10'],
            'employee_clock_in_out' => ['boolean'],
            'show_clock_in_button' => ['boolean'],
            'qr_code' => ['boolean'],
            'auto_clock_in' => ['boolean'],
            'auto_clock_in_location' => ['nullable', 'in:office,home'],
            'save_current_location' => ['boolean'],
            'ip_check' => ['boolean'],
            'ip_address' => ['nullable', 'array'],
            'ip_address.*' => ['nullable', 'string', 'max:64'],
            'radius_check' => ['boolean'],
            'radius' => ['nullable', 'integer', 'min:10', 'max:100000'],
            'week_start_from' => ['nullable', 'in:0,1,2,3,4,5,6'],
            'allow_shift_change' => ['boolean'],
            'alert_after_status' => ['boolean'],
            'alert_after' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'monthly_report' => ['boolean'],
            'monthly_report_roles' => ['nullable', 'array'],
            'monthly_report_roles.*' => ['string', 'max:80'],
            'selected_report_employees' => ['nullable', 'array'],
            'selected_report_employees.*' => ['integer'],
            'default_shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'office_open_days' => ['required', 'array', 'min:1'],
            'office_open_days.*' => ['integer', 'min:0', 'max:6'],
        ];
    }
}
