<?php

namespace App\Modules\HR\Employees\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Employee|null $employee */
        $employee = $this->route('employee');
        $actor = $this->user();
        if (!$employee || !$actor) {
            return false;
        }
        if (PermissionScope::isSuperAdmin($actor)) {
            return true;
        }
        $scope = PermissionScope::permission($actor, 'edit_employees');
        return PermissionScope::matchesRecord($scope, $actor->id, $employee->user_id, $employee->added_by);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Employee $employee */
        $employee = $this->route('employee');

        return [
            'employee_code' => ['required', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'unique:users,email,' . $employee->user_id],
            'password' => ['nullable', 'string', 'min:8'],
            'status' => ['required', 'in:active,inactive'],
            'designation_id' => ['required', 'exists:designations,id'],
            'department_id' => ['required', 'exists:departments,id'],
            'image' => ['nullable', 'image', 'max:2048'],
            'country_id' => ['nullable', 'exists:countries,id'],
            'country_phonecode' => ['nullable', 'regex:/^[0-9]+$/', 'max:6'],
            'mobile' => ['nullable', 'regex:/^[0-9]+$/', 'min:7', 'max:15'],
            'gender' => ['required', 'in:male,female,others'],
            'joining_date' => ['required', 'date'],
            'last_date' => ['nullable', 'date', 'after_or_equal:joining_date'],
            'probation_end_date' => ['nullable', 'date'],
            'notice_period_start_date' => ['nullable', 'date'],
            'notice_period_end_date' => ['nullable', 'date', 'after_or_equal:notice_period_start_date'],
            'date_of_birth' => ['nullable', 'date', 'before:today', 'after:1920-01-01'],
            'reporting_manager_id' => [
                'nullable',
                'exists:users,id',
                Rule::notIn([$employee->user_id]),
            ],
            'locale' => ['nullable', 'string', 'max:10'],
            'role' => ['required', 'exists:roles,name'],
            'address' => ['nullable', 'string', 'max:1000'],
            'about_me' => ['nullable', 'string', 'max:2000'],
            'login_allowed' => ['required', 'boolean'],
            'email_notifications' => ['required', 'boolean'],
            'hourly_rate' => ['nullable', 'numeric', 'min:0'],
            'slack_username' => ['nullable', 'string', 'max:80'],
            'skills' => ['nullable', 'string', 'max:500'],
            'employment_type' => ['nullable', 'string', 'max:40'],
            'marital_status' => ['nullable', 'string', 'max:30'],
            'extension_no' => ['nullable', 'regex:/^[0-9]+$/', 'max:10'],
            'cnic_passport' => ['nullable', 'string', 'max:80'],
            'father_husband_name' => ['nullable', 'string', 'max:150'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reporting_manager_id.not_in' => 'An employee cannot report to themselves.',
        ];
    }
}
