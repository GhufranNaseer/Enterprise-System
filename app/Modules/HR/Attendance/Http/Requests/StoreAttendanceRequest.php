<?php

namespace App\Modules\HR\Attendance\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use Illuminate\Foundation\Http\FormRequest;

class StoreAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();
        if (PermissionScope::isSuperAdmin($actor)) {
            return true;
        }
        return in_array(PermissionScope::permission($actor, 'add_attendance'), ['all', 'added'], true);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'work_from_type' => ['nullable', 'in:office,home,other'],
            'auto_detect_flags' => ['nullable', 'boolean'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ];
    }
}
