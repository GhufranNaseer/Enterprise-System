<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Http\Requests\SaveLeaveTypeRequest;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LeaveSettingController extends Controller
{
    public function updateGeneral(Request $request): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $validated = $request->validate([
            'leaves_start_from' => ['required', 'in:joining_date,year_start'],
            'year_starts_from' => ['required', 'integer', 'min:1', 'max:12'],
            'manager_permission' => ['required', 'in:pre-approve,approved,cannot-approve'],
        ]);

        $setting = LeaveSetting::firstOrNew([]);
        $setting->fill($validated);
        $setting->save();

        return back()->with('success', 'Leave general settings updated.');
    }

    public function storeType(SaveLeaveTypeRequest $request): RedirectResponse
    {
        $leaveType = LeaveType::create($request->normalizedPayload());
        $employeeIds = User::where('is_employee', true)->pluck('id')->all();

        foreach ($employeeIds as $userId) {
            EmployeeLeaveQuota::updateOrCreate(
                ['user_id' => $userId, 'leave_type_id' => $leaveType->id],
                ['allocated_days' => (float) $leaveType->annual_quota]
            );
        }

        return back()->with('success', "Leave type '{$leaveType->name}' created and assigned to " . count($employeeIds) . ' employees.');
    }

    public function updateType(SaveLeaveTypeRequest $request, LeaveType $leaveType): RedirectResponse
    {
        $previousQuota = (float) $leaveType->annual_quota;
        $syncMode = (string) $request->input('quota_sync_mode', 'preserve_custom');

        $leaveType->update($request->normalizedPayload());
        $newQuota = (float) $leaveType->annual_quota;

        $employeeIds = User::where('is_employee', true)->pluck('id')->all();
        $existingQuotas = EmployeeLeaveQuota::where('leave_type_id', $leaveType->id)->get()->keyBy('user_id');

        foreach ($employeeIds as $userId) {
            $existing = $existingQuotas->get($userId);
            if (!$existing) {
                EmployeeLeaveQuota::create([
                    'user_id' => $userId,
                    'leave_type_id' => $leaveType->id,
                    'allocated_days' => $newQuota,
                ]);
                continue;
            }

            if ($syncMode === 'overwrite_all') {
                $existing->update(['allocated_days' => $newQuota]);
            } elseif ($syncMode === 'preserve_custom' && abs((float) $existing->allocated_days - $previousQuota) < 0.001) {
                $existing->update(['allocated_days' => $newQuota]);
            }
        }

        return back()->with('success', "Leave type '{$leaveType->name}' updated.");
    }

    public function syncQuotas(Request $request): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        $mode = (string) $request->input('mode', 'overwrite_all');
        $leaveTypes = LeaveType::all();
        $employeeIds = User::where('is_employee', true)->pluck('id')->all();

        DB::transaction(function () use ($leaveTypes, $employeeIds, $mode) {
            foreach ($leaveTypes as $lt) {
                $existingByUser = EmployeeLeaveQuota::where('leave_type_id', $lt->id)->get()->keyBy('user_id');
                foreach ($employeeIds as $userId) {
                    $existing = $existingByUser->get($userId);
                    if (!$existing) {
                        EmployeeLeaveQuota::create([
                            'user_id' => $userId,
                            'leave_type_id' => $lt->id,
                            'allocated_days' => (float) $lt->annual_quota,
                        ]);
                    } elseif ($mode === 'overwrite_all') {
                        $existing->update(['allocated_days' => (float) $lt->annual_quota]);
                    }
                }
            }
        });

        $label = $mode === 'overwrite_all'
            ? 'Synced and reset all employee leave quotas to global Leave Type defaults'
            : 'Backfilled missing employee leave quotas while preserving individual custom overrides';

        return back()->with('success', "{$label} (" . count($employeeIds) . ' employees).');
    }

    public function destroyType(Request $request, LeaveType $leaveType): RedirectResponse
    {
        $this->authorizeLeaveSettings($request);

        EmployeeLeaveQuota::where('leave_type_id', $leaveType->id)->delete();
        $leaveType->delete();

        return back()->with('success', 'Leave type deleted.');
    }

    private function authorizeLeaveSettings(Request $request): void
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_leave_setting') !== 'all') {
            abort(403, 'You do not have permission to manage leave settings.');
        }
    }
}
