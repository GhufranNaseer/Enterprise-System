<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BiometricWebhookController extends Controller
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    public function punch(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'device_sn' => ['required', 'string', 'max:64'],
            'employee_code' => ['nullable', 'string', 'max:60'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'punch_time' => ['required', 'date'],
            'state' => ['nullable', 'in:in,out,auto'],
        ]);

        $employee = !empty($validated['user_id'])
            ? Employee::where('user_id', $validated['user_id'])->first()
            : (!empty($validated['employee_code']) ? Employee::where('employee_code', $validated['employee_code'])->first() : null);

        if (!$employee) {
            return response()->json(['message' => 'Employee not found for biometric punch.'], 404);
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $punchLocal = Carbon::parse($validated['punch_time'], $tz);
        $punchUtc = $punchLocal->copy()->setTimezone('UTC');
        $dateStr = $punchLocal->format('Y-m-d');
        $dayStartUtc = $punchLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $punchLocal->copy()->endOfDay()->setTimezone('UTC');

        $setting = AttendanceSetting::with('defaultShift')->first();
        $shiftId = $this->policy->resolveShiftId((int) $employee->user_id, $dateStr, $setting);
        $shift = $shiftId ? Shift::find($shiftId) : $setting?->defaultShift;

        $openPunch = Attendance::where('user_id', $employee->user_id)
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->whereNull('clock_out_time')
            ->latest('clock_in_time')
            ->first();

        $state = $validated['state'] ?? 'auto';
        if (($state === 'out' || ($state === 'auto' && $openPunch)) && $openPunch) {
            $old = $openPunch->toArray();
            $openPunch->update([
                'clock_out_time' => $punchUtc,
                'clock_out_ip' => $validated['device_sn'],
            ]);
            $fresh = $openPunch->fresh()->toArray();
            $this->policy->logAudit($openPunch, 'updated', null, $validated['device_sn'], 'Biometric device clock-out', $old, $fresh, $this->policy->computeDiff($old, $fresh), $validated['device_sn']);

            return response()->json(['status' => 'clocked_out', 'attendance_id' => $openPunch->id]);
        }

        [$late, $halfDay] = $this->policy->resolveLateAndHalfDayFlags($punchLocal, $shift, $setting, true, false, false);
        $attendance = Attendance::create([
            'user_id' => $employee->user_id,
            'shift_id' => $shiftId,
            'clock_in_time' => $punchUtc,
            'working_from' => 'office',
            'work_from_type' => 'office',
            'source' => 'biometric',
            'late' => $late,
            'half_day' => $halfDay,
            'clock_in_ip' => $validated['device_sn'],
        ]);
        $this->policy->logAudit($attendance, 'created', null, $validated['device_sn'], 'Biometric device clock-in', null, $attendance->toArray(), null, $validated['device_sn']);

        return response()->json(['status' => 'clocked_in', 'attendance_id' => $attendance->id], 201);
    }
}
