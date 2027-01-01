<?php

namespace App\Modules\HR\Attendance\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Attendance|null $attendance */
        $attendance = $this->route('attendance');
        $actor = $this->user();
        if (!$attendance || !$actor) {
            return false;
        }
        if (PermissionScope::isSuperAdmin($actor)) {
            return true;
        }
        $editScope = PermissionScope::permission($actor, 'edit_attendance');
        $isDirectReport = Employee::where('user_id', $attendance->user_id)->where('reporting_manager_id', $actor->id)->exists();

        return app(AttendancePolicyService::class)->canMutateAttendance(
            $editScope,
            $actor->id,
            $attendance->user_id,
            $attendance->added_by,
            $isDirectReport,
            true
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'date' => ['required', 'date'],
            'clock_in_time' => ['required', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'work_from_type' => ['nullable', 'in:office,home,other'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'edit_reason' => ['nullable', 'string', 'max:500'],
        ];
    }
}
