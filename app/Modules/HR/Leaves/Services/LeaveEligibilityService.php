<?php

namespace App\Modules\HR\Leaves\Services;

use App\Models\User;
use App\Modules\HR\Leaves\Models\LeaveType;
use Carbon\Carbon;

class LeaveEligibilityService
{
    /**
     * Exact functional port of legacy Worksuite LeaveType::leaveTypeCodition.
     *
     * @param  array<int, int|string>  $userRoleIds
     */
    public function isEligible(LeaveType $leaveType, User $user, array $userRoleIds = [], ?Carbon $asOf = null): bool
    {
        $employee = $user->employee;
        $today = ($asOf ?? now())->format('Y-m-d');

        // 1. Probation restriction
        if ($employee && $employee->probation_end_date && !$leaveType->allowed_probation) {
            if ($employee->probation_end_date->format('Y-m-d') >= $today) {
                return false;
            }
        }

        // 2. Notice period restriction
        if ($employee && $employee->notice_period_start_date && !$leaveType->allowed_notice) {
            if ($employee->notice_period_start_date->format('Y-m-d') <= $today) {
                return false;
            }
        }

        // 3. Gender restriction
        if (is_array($leaveType->gender) && count($leaveType->gender) > 0 && $user->gender !== null) {
            if (!in_array((string) $user->gender, array_map('strval', $leaveType->gender), true)) {
                return false;
            }
        }

        // 4. Marital status restriction
        if (is_array($leaveType->marital_status) && count($leaveType->marital_status) > 0 && $employee?->marital_status !== null) {
            if (!in_array((string) $employee->marital_status, array_map('strval', $leaveType->marital_status), true)) {
                return false;
            }
        }

        // 5. Department restriction
        if (is_array($leaveType->department) && count($leaveType->department) > 0 && $employee?->department_id !== null) {
            if (!in_array((string) $employee->department_id, array_map('strval', $leaveType->department), true)) {
                return false;
            }
        }

        // 6. Designation restriction
        if (is_array($leaveType->designation) && count($leaveType->designation) > 0 && $employee?->designation_id !== null) {
            if (!in_array((string) $employee->designation_id, array_map('strval', $leaveType->designation), true)) {
                return false;
            }
        }

        // 7. Role restriction
        if (is_array($leaveType->role) && count($leaveType->role) > 0) {
            $allowed = array_map('strval', $leaveType->role);
            $userRoles = array_map('strval', $userRoleIds);
            if (empty(array_intersect($userRoles, $allowed))) {
                return false;
            }
        }

        // 8. Effective-after tenure restriction
        if ($leaveType->effective_after !== null && $leaveType->effective_type !== null && $employee?->joining_date) {
            $effectiveDate = $leaveType->effective_type === 'days'
                ? $employee->joining_date->copy()->addDays($leaveType->effective_after)->format('Y-m-d')
                : $employee->joining_date->copy()->addMonths($leaveType->effective_after)->format('Y-m-d');

            if ($today <= $effectiveDate) {
                return false;
            }
        }

        return true;
    }
}
