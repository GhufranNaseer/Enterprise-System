<?php

namespace App\Modules\HR\Biometric\Services;

use App\Modules\HR\Shifts\Models\EmployeeShift;
use App\Modules\HR\Shifts\Models\EmployeeShiftSchedule;
use Carbon\Carbon;

class ShiftWindowResolver
{
    public function resolve(int $userId, Carbon $punchTime): array
    {
        $schedule = class_exists(EmployeeShiftSchedule::class)
            ? EmployeeShiftSchedule::with('shift')
                ->where('user_id', $userId)
                ->whereDate('date', $punchTime->toDateString())
                ->first()
            : null;

        $shift = $schedule?->shift ?? (class_exists(EmployeeShift::class) ? EmployeeShift::first() : null);

        if (!$shift || !$shift->office_start_time) {
            return ['late' => false, 'half_day' => false];
        }

        $start = Carbon::parse($punchTime->toDateString() . ' ' . $shift->office_start_time);
        $lateGrace = (int) ($shift->late_mark_duration ?? 15);
        $halfDayAfter = (int) ($shift->halfday_mark_time ? $start->diffInMinutes(Carbon::parse($punchTime->toDateString() . ' ' . $shift->halfday_mark_time), false) : 180);

        $diffMinutes = $start->diffInMinutes($punchTime, false);

        return [
            'late' => $diffMinutes > $lateGrace,
            'half_day' => $halfDayAfter > 0 && $diffMinutes > $halfDayAfter,
        ];
    }
}
