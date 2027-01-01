<?php

namespace App\Console\Commands;

use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use Carbon\Carbon;
use Illuminate\Console\Command;

class AutoClockInCommand extends Command
{
    protected $signature = 'hr:auto-clock-in';
    protected $description = 'Automatically clock in active employees when auto_clock_in is enabled in Attendance Settings.';

    public function handle(AttendancePolicyService $policy): int
    {
        $setting = AttendanceSetting::with('defaultShift')->first();
        if (!$setting || !$setting->auto_clock_in) {
            $this->info('Auto clock-in is disabled in Attendance Settings.');
            return self::SUCCESS;
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $todayStr = $nowLocal->format('Y-m-d');

        if (Holiday::whereDate('date', $todayStr)->exists()) {
            return self::SUCCESS;
        }

        $openDays = $policy->resolveOpenDays($setting);
        if (!$policy->isOpenDay($nowLocal, $openDays)) {
            return self::SUCCESS;
        }

        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $punchedIds = Attendance::whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->pluck('user_id')->flip()->all();
        $leaveIds = Leave::where('status', 'approved')->whereDate('leave_date', $todayStr)->pluck('user_id')->flip()->all();

        $created = 0;
        $location = $setting->auto_clock_in_location ?: 'office';

        $employees = Employee::whereHas('user', fn ($u) => $u->where('status', 'active'))->get();
        foreach ($employees as $emp) {
            if (isset($punchedIds[$emp->user_id]) || isset($leaveIds[$emp->user_id])) {
                continue;
            }
            $shiftId = $policy->resolveShiftId((int) $emp->user_id, $todayStr, $setting);
            Attendance::create([
                'user_id' => $emp->user_id,
                'shift_id' => $shiftId,
                'clock_in_time' => $nowLocal->copy()->setTimezone('UTC'),
                'working_from' => $location,
                'work_from_type' => in_array($location, ['office', 'home', 'other'], true) ? $location : 'office',
                'source' => 'auto_clock_in',
                'late' => false,
                'half_day' => false,
            ]);
            $created++;
        }

        $this->info("Auto clocked-in {$created} employees.");
        return self::SUCCESS;
    }
}
