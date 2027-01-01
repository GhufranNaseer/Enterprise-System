<?php

namespace App\Console\Commands;

use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class SendAttendanceReminder extends Command
{
    protected $signature = 'hr:send-attendance-reminder';
    protected $description = 'Send attendance clock-in reminders to active employees who have not clocked in after alert_after minutes.';

    public function handle(AttendancePolicyService $policy, SystemNotificationService $notifications): int
    {
        $setting = AttendanceSetting::with('defaultShift')->first();
        if (!$setting || !$setting->alert_after_status || (int) $setting->alert_after <= 0) {
            $this->info('Attendance reminder is disabled in Attendance Settings.');
            return self::SUCCESS;
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $todayStr = $nowLocal->format('Y-m-d');

        if (Holiday::whereDate('date', $todayStr)->exists()) {
            return self::SUCCESS;
        }

        $shiftStart = Carbon::parse("{$todayStr} " . ($setting->defaultShift?->office_start_time ?? $setting->office_start_time ?? '09:00:00'), $tz);
        if ($nowLocal->lt($shiftStart->copy()->addMinutes((int) $setting->alert_after))) {
            return self::SUCCESS;
        }

        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $punchedIds = Attendance::whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->pluck('user_id')->all();
        $leaveIds = Leave::where('status', 'approved')->whereDate('leave_date', $todayStr)->pluck('user_id')->all();
        $skipIds = array_flip(array_merge($punchedIds, $leaveIds));

        $openDays = $policy->resolveOpenDays($setting);
        if (!$policy->isOpenDay($nowLocal, $openDays)) {
            return self::SUCCESS;
        }

        $targets = Employee::with('user')
            ->whereHas('user', fn ($u) => $u->where('status', 'active'))
            ->get()
            ->filter(fn (Employee $e) => $e->user && !isset($skipIds[$e->user_id]))
            ->filter(fn (Employee $e) => Cache::add("att_reminder:{$e->user_id}:{$todayStr}", true, $nowLocal->copy()->endOfDay()))
            ->map(fn (Employee $e) => $e->user);

        $notifications->notifyUsers(
            $targets,
            'attendance-reminder',
            'Attendance Clock-In Reminder',
            "You have not clocked in yet for {$todayStr}. Please mark your attendance.",
            '/attendance'
        );

        $this->info("Sent attendance reminders to {$targets->count()} employees.");
        return self::SUCCESS;
    }
}
