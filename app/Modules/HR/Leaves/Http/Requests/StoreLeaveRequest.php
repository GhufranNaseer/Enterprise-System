<?php

namespace App\Modules\HR\Leaves\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use Illuminate\Foundation\Http\FormRequest;

class StoreLeaveRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();
        return PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'add_leave') !== 'none';
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'user_id' => ['required', 'exists:users,id'],
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'duration' => ['required', 'in:single,multiple,first_half,second_half'],
            'leave_date' => ['required_unless:duration,multiple', 'nullable', 'date'],
            'multi_start_date' => ['required_if:duration,multiple', 'nullable', 'date'],
            'multi_end_date' => ['required_if:duration,multiple', 'nullable', 'date'],
            'status' => ['nullable', 'in:pending,approved'],
            'reason' => ['required', 'string', 'max:2000'],
            'uploads' => ['nullable', 'array'],
            'uploads.*' => ['file', 'max:10240'],
        ];
    }
}
