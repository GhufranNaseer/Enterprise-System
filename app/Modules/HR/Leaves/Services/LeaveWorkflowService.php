<?php

namespace App\Modules\HR\Leaves\Services;

use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LeaveWorkflowService
{
    public function __construct(
        private readonly LeaveBalanceService $balances,
    ) {}

    /**
     * Create single, half-day, or multi-day leave request with full legacy rules.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?int $actorId = null): Leave
    {
        $userId = (int) $data['user_id'];
        $leaveTypeId = (int) $data['leave_type_id'];
        $duration = (string) ($data['duration'] ?? 'single');
        $status = in_array($data['status'] ?? 'pending', ['pending', 'approved'], true)
            ? (string) ($data['status'] ?? 'pending')
            : 'pending';
        $reason = (string) $data['reason'];

        $leaveType = LeaveType::findOrFail($leaveTypeId);
        $groupToken = Str::random(16);

        if ($duration === 'multiple') {
            $start = Carbon::parse($data['multi_start_date'])->startOfDay();
            $end = Carbon::parse($data['multi_end_date'])->startOfDay();
            if ($end->lt($start)) {
                throw ValidationException::withMessages(['multi_end_date' => 'End date must be on or after start date.']);
            }

            $allDates = [];
            foreach (CarbonPeriod::create($start, $end) as $d) {
                $allDates[] = $d->format('Y-m-d');
            }

            $overlap = Leave::where('user_id', $userId)
                ->where('status', '!=', 'rejected')
                ->whereIn('leave_date', $allDates)
                ->exists();
            if ($overlap) {
                throw ValidationException::withMessages(['multi_start_date' => 'Leave already applied on one or more selected dates.']);
            }

            $holidays = Holiday::whereIn('date', $allDates)
                ->pluck('date')
                ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
                ->all();
            $workingDates = array_values(array_filter($allDates, fn ($d) => !in_array($d, $holidays, true)));

            if (empty($workingDates)) {
                throw ValidationException::withMessages(['multi_start_date' => 'Selected range contains only holidays.']);
            }

            $bal = $this->balances->balanceForType($userId, $leaveTypeId, $workingDates[0]);
            if (($bal['used'] + count($workingDates)) > $bal['allocated']) {
                throw ValidationException::withMessages(['leave_type_id' => 'Insufficient leave balance. Remaining: ' . $bal['remaining'] . ' day(s).']);
            }

            $this->assertMonthlyLimit($userId, $leaveType, $workingDates, (float) count($workingDates));

            $created = null;
            DB::transaction(function () use ($workingDates, $userId, $leaveType, $groupToken, $reason, $status, $actorId, &$created) {
                foreach ($workingDates as $dateStr) {
                    $created = Leave::create([
                        'user_id' => $userId,
                        'leave_type_id' => $leaveType->id,
                        'group_token' => $groupToken,
                        'duration' => 'multiple',
                        'leave_date' => $dateStr,
                        'reason' => $reason,
                        'status' => $status,
                        'paid' => $leaveType->paid,
                        'approved_by' => $status === 'approved' ? $actorId : null,
                        'approved_at' => $status === 'approved' ? now() : null,
                        'added_by' => $actorId,
                    ]);
                }
            });

            return $created;
        }

        $dateStr = Carbon::parse($data['leave_date'])->format('Y-m-d');
        if (Holiday::whereDate('date', $dateStr)->exists()) {
            throw ValidationException::withMessages(['leave_date' => 'Cannot apply leave on a holiday.']);
        }

        $isHalf = in_array($duration, ['first_half', 'second_half'], true);
        $dbDuration = $isHalf ? 'half day' : 'single';
        $increment = $isHalf ? 0.5 : 1.0;

        $existing = Leave::where('user_id', $userId)
            ->where('status', '!=', 'rejected')
            ->whereDate('leave_date', $dateStr)
            ->get();

        if ($dbDuration === 'single' && $existing->isNotEmpty()) {
            throw ValidationException::withMessages(['leave_date' => 'Leave already applied for this date.']);
        }

        if ($isHalf) {
            if ($existing->count() >= 2
                || $existing->contains(fn ($l) => $l->duration !== 'half day')
                || $existing->contains(fn ($l) => $l->half_day_type === $duration)
            ) {
                throw ValidationException::withMessages(['leave_date' => 'Conflicting leave already exists on this date.']);
            }
        }

        $bal = $this->balances->balanceForType($userId, $leaveTypeId, $dateStr);
        if (($bal['used'] + $increment) > $bal['allocated']) {
            throw ValidationException::withMessages(['leave_type_id' => 'Insufficient leave balance. Remaining: ' . $bal['remaining'] . ' day(s).']);
        }

        $this->assertMonthlyLimit($userId, $leaveType, [$dateStr], $increment);

        return Leave::create([
            'user_id' => $userId,
            'leave_type_id' => $leaveType->id,
            'group_token' => $groupToken,
            'duration' => $dbDuration,
            'half_day_type' => $isHalf ? $duration : null,
            'leave_date' => $dateStr,
            'reason' => $reason,
            'status' => $status,
            'paid' => $leaveType->paid,
            'approved_by' => $status === 'approved' ? $actorId : null,
            'approved_at' => $status === 'approved' ? now() : null,
            'added_by' => $actorId,
        ]);
    }

    public function approve(Leave $leave, ?int $approverId = null, ?string $reason = null): Leave
    {
        $leave->update([
            'status' => 'approved',
            'approve_reason' => $reason,
            'reject_reason' => null,
            'approved_by' => $approverId,
            'approved_at' => now(),
        ]);

        return $leave->refresh();
    }

    public function reject(Leave $leave, ?int $approverId = null, ?string $reason = null): Leave
    {
        $leave->update([
            'status' => 'rejected',
            'reject_reason' => $reason,
            'approved_by' => $approverId,
            'approved_at' => now(),
        ]);

        return $leave->refresh();
    }

    /**
     * @param  array<int, string>  $dates
     */
    private function assertMonthlyLimit(int $userId, LeaveType $leaveType, array $dates, float $adding): void
    {
        if ($leaveType->monthly_limit <= 0) {
            return;
        }

        foreach ($dates as $dateStr) {
            $mStart = Carbon::parse($dateStr)->startOfMonth()->toDateString();
            $mEnd = Carbon::parse($dateStr)->endOfMonth()->toDateString();

            $full = Leave::where('user_id', $userId)
                ->where('leave_type_id', $leaveType->id)
                ->where('duration', '<>', 'half day')
                ->whereIn('status', ['approved', 'pending'])
                ->whereBetween('leave_date', [$mStart, $mEnd])
                ->count();

            $half = Leave::where('user_id', $userId)
                ->where('leave_type_id', $leaveType->id)
                ->where('duration', 'half day')
                ->whereIn('status', ['approved', 'pending'])
                ->whereBetween('leave_date', [$mStart, $mEnd])
                ->count();

            if (($full + ($half * 0.5) + $adding) > $leaveType->monthly_limit) {
                throw ValidationException::withMessages([
                    'leave_type_id' => "Monthly limit ({$leaveType->monthly_limit}) exceeded for {$leaveType->name}.",
                ]);
            }
        }
    }
}
