<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class EmployeeQuotaController extends Controller
{
    public function update(Request $request, Employee $employee, EmployeeLeaveQuota $quota): RedirectResponse
    {
        $this->authorizeQuota($request);
        abort_unless((int) $quota->user_id === (int) $employee->user_id, 404);

        $validated = $request->validate([
            'allocated_days' => ['required', 'numeric', 'min:0', 'max:365'],
        ]);

        $quota->update(['allocated_days' => (float) $validated['allocated_days']]);

        return back()->with('success', 'Leave quota updated.');
    }

    public function updateByType(Request $request, Employee $employee, LeaveType $leaveType): RedirectResponse
    {
        $this->authorizeQuota($request);

        $validated = $request->validate([
            'allocated_days' => ['required', 'numeric', 'min:0', 'max:365'],
        ]);

        EmployeeLeaveQuota::updateOrCreate(
            ['user_id' => $employee->user_id, 'leave_type_id' => $leaveType->id],
            ['allocated_days' => (float) $validated['allocated_days']]
        );

        return back()->with('success', "Updated {$leaveType->name} quota to {$validated['allocated_days']} days.");
    }

    public function reset(Request $request, Employee $employee): RedirectResponse
    {
        $this->authorizeQuota($request);

        foreach (LeaveType::all() as $lt) {
            EmployeeLeaveQuota::updateOrCreate(
                ['user_id' => $employee->user_id, 'leave_type_id' => $lt->id],
                ['allocated_days' => (float) $lt->annual_quota]
            );
        }

        return back()->with('success', 'Employee leave quotas reset to global company defaults.');
    }

    private function authorizeQuota(Request $request): void
    {
        $actor = $request->user();
        $canUpdate = PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'update_leaves_quota') === 'all'
            || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';

        if (!$canUpdate) {
            abort(403, 'You do not have permission to update employee leave quotas.');
        }
    }
}
