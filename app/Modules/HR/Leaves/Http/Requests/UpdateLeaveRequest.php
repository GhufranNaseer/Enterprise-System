<?php

namespace App\Modules\HR\Leaves\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Leaves\Models\Leave;
use Illuminate\Foundation\Http\FormRequest;

class UpdateLeaveRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Leave|null $leave */
        $leave = $this->route('leave');
        $actor = $this->user();
        if (!$leave || !$actor || $leave->status !== 'pending') {
            return false;
        }
        if (PermissionScope::isSuperAdmin($actor)) {
            return true;
        }
        $scope = PermissionScope::permission($actor, 'edit_leave');
        return PermissionScope::matchesRecord($scope, $actor->id, $leave->user_id, $leave->added_by);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'leave_date' => ['required', 'date'],
            'duration' => ['nullable', 'in:single,first_half,second_half'],
            'status' => ['required', 'in:pending,approved,rejected'],
            'reason' => ['required', 'string', 'max:2000'],
            'reject_reason' => ['nullable', 'string', 'max:1000'],
            'uploads' => ['nullable', 'array'],
            'uploads.*' => ['file', 'max:10240'],
        ];
    }
}
