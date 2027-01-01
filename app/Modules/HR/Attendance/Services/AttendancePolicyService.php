<?php

namespace App\Modules\HR\Attendance\Services;

use App\Models\User;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceAuditLog;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;

class AttendancePolicyService
{
    public const COMPANY_TIMEZONE = 'Asia/Karachi';

    public static function companyTimezone(): string
    {
        try {
            $tz = CompanySetting::first()?->timezone;
            return $tz ?: self::COMPANY_TIMEZONE;
        } catch (\Throwable) {
            return self::COMPANY_TIMEZONE;
        }
    }

    /**
     * @return array<int, int>
     */
    public function resolveOpenDays(?AttendanceSetting $setting): array
    {
        $raw = $setting?->defaultShift?->office_open_days ?? $setting?->office_open_days;
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && !empty($decoded)) {
                return array_map('intval', $decoded);
            }
        } elseif (is_array($raw) && !empty($raw)) {
            return array_map('intval', $raw);
        }

        return [1, 2, 3, 4, 5];
    }

    /**
     * @param  array<int, int>  $openDays
     */
    public function isOpenDay(Carbon $date, array $openDays): bool
    {
        if (in_array(0, $openDays, true)) {
            return in_array($date->dayOfWeek, $openDays, true);
        }

        return in_array($date->dayOfWeekIso, $openDays, true);
    }

    /**
     * @param  array<int, int>  $openDays
     */
    public function isDayOff(Carbon $date, ?ShiftSchedule $schedule, array $openDays): bool
    {
        if ($schedule && $schedule->shift) {
            $name = strtolower((string) $schedule->shift->name);
            if (str_contains($name, 'day off') || $name === 'off') {
                return true;
            }
            $shiftOpen = $schedule->shift->office_open_days;
            if (is_array($shiftOpen) && !empty($shiftOpen)) {
                return !$this->isOpenDay($date, array_map('intval', $shiftOpen));
            }
            return false;
        }

        return !$this->isOpenDay($date, $openDays);
    }

    public function resolveShiftId(int $userId, string $dateStr, ?AttendanceSetting $setting): ?int
    {
        $schedule = ShiftSchedule::where('user_id', $userId)
            ->whereDate('date', $dateStr)
            ->first();

        return $schedule?->shift_id ?? $setting?->default_shift_id;
    }

    /**
     * @param  array<int, Attendance>  $atts
     */
    public function calculateEntriesMinutes(array $atts, ?AttendanceSetting $setting, string $tz, string $todayStr): int
    {
        $dayMinutes = 0;
        $officeEndStr = $setting?->defaultShift?->office_end_time ?? $setting?->office_end_time ?? '17:30:00';

        foreach ($atts as $a) {
            if (!$a->clock_in_time) {
                continue;
            }
            $inLocal = $a->clock_in_time->copy()->setTimezone($tz);
            if ($a->clock_out_time) {
                $outLocal = $a->clock_out_time->copy()->setTimezone($tz);
                if ($outLocal->greaterThan($inLocal)) {
                    $dayMinutes += $inLocal->diffInMinutes($outLocal);
                }
            } elseif ($inLocal->format('Y-m-d') < $todayStr) {
                $defaultEnd = Carbon::parse($inLocal->format('Y-m-d') . ' ' . $officeEndStr, $tz);
                if ($defaultEnd->greaterThan($inLocal)) {
                    $dayMinutes += $inLocal->diffInMinutes($defaultEnd);
                }
            }
        }

        return $dayMinutes;
    }

    /**
     * @return array{0: bool, 1: bool}
     */
    public function resolveLateAndHalfDayFlags(
        Carbon $clockInLocal,
        ?Shift $shift,
        ?AttendanceSetting $setting,
        bool $autoDetect,
        bool $manualLate,
        bool $manualHalfDay
    ): array {
        if (!$autoDetect) {
            return [$manualHalfDay ? false : $manualLate, $manualHalfDay];
        }

        $dateStr = $clockInLocal->format('Y-m-d');
        $startStr = $shift?->office_start_time ?? $setting?->office_start_time ?? '09:00:00';
        $halfMarkStr = $shift?->halfday_mark_time ?? $setting?->halfday_mark_time;
        $graceMins = (int) ($shift?->late_mark_duration ?? $setting?->late_mark_duration ?? 20);

        $isHalf = false;
        if (!empty($halfMarkStr)) {
            $halfThreshold = Carbon::parse("{$dateStr} {$halfMarkStr}", self::companyTimezone());
            if ($clockInLocal->greaterThanOrEqualTo($halfThreshold)) {
                $isHalf = true;
            }
        }

        $isLate = false;
        if (!$isHalf) {
            $lateThreshold = Carbon::parse("{$dateStr} {$startStr}", self::companyTimezone())->addMinutes($graceMins);
            if ($clockInLocal->greaterThan($lateThreshold)) {
                $isLate = true;
            }
        }

        return [$isLate, $isHalf];
    }

    public function isBiometricRecord(Attendance $att): bool
    {
        if ($att->source === 'biometric') {
            return true;
        }
        return !empty($att->clock_in_ip) && (bool) preg_match('/^[A-Z]{2,}[A-Z0-9_-]{4,}$/i', $att->clock_in_ip);
    }

    /**
     * @param  array<int, int>  $managedUserIds
     */
    public function applyEmployeeVisibilityScope($query, string $scope, ?User $actor, array $managedUserIds): void
    {
        if ($scope === 'all') {
            return;
        }
        if (!$actor || $scope === 'none') {
            $query->whereRaw('1 = 0');
            return;
        }

        $allowedUserIds = array_values(array_unique([$actor->id, ...$managedUserIds]));

        if ($scope === 'owned') {
            $query->whereIn('user_id', $allowedUserIds);
        } elseif ($scope === 'added' || $scope === 'both') {
            $query->where(function ($q) use ($actor, $allowedUserIds) {
                $q->whereIn('user_id', $allowedUserIds)->orWhere('added_by', $actor->id);
            });
        }
    }

    /**
     * @param  array<int, int>  $managedUserIds
     */
    public function applyAttendanceViewScope($query, string $scope, ?User $actor, array $managedUserIds): void
    {
        if ($scope === 'all') {
            return;
        }
        if (!$actor || $scope === 'none') {
            $query->whereRaw('1 = 0');
            return;
        }

        $allowedUserIds = array_values(array_unique([$actor->id, ...$managedUserIds]));

        if ($scope === 'owned') {
            $query->whereIn('user_id', $allowedUserIds);
        } elseif ($scope === 'added') {
            $query->where(function ($q) use ($actor, $managedUserIds) {
                $q->where('added_by', $actor->id)->orWhere('user_id', $actor->id);
                if (!empty($managedUserIds)) {
                    $q->orWhereIn('user_id', $managedUserIds);
                }
            });
        } elseif ($scope === 'both') {
            $query->where(function ($q) use ($actor, $allowedUserIds) {
                $q->whereIn('user_id', $allowedUserIds)->orWhere('added_by', $actor->id);
            });
        }
    }

    public function canMutateAttendance(
        string $scope,
        ?int $actorId,
        ?int $ownerId,
        ?int $addedBy,
        bool $isDirectReport,
        bool $allowReportingManager
    ): bool {
        if ($scope === 'all') {
            return true;
        }
        if (!$actorId || $scope === 'none') {
            return false;
        }
        if ($allowReportingManager && $isDirectReport) {
            return true;
        }
        return match ($scope) {
            'owned' => (int) $ownerId === (int) $actorId,
            'added' => $addedBy !== null && (int) $addedBy === (int) $actorId,
            'both' => (int) $ownerId === (int) $actorId || ($addedBy !== null && (int) $addedBy === (int) $actorId),
            default => false,
        };
    }

    /**
     * @param  array<string, mixed>|null  $changedFields
     * @return array<int, array{field: string, old: string, new: string}>
     */
    public function formatChangedFields(?array $changedFields, string $tz): array
    {
        if (empty($changedFields) || !is_array($changedFields)) {
            return [];
        }

        $result = [];
        foreach ($changedFields as $field => $diff) {
            if (!is_array($diff)) {
                continue;
            }
            $oldRaw = $diff['old'] ?? null;
            $newRaw = $diff['new'] ?? null;

            $oldLabel = ($oldRaw === null || $oldRaw === '') ? 'empty' : (string) $oldRaw;
            $newLabel = ($newRaw === null || $newRaw === '') ? 'empty' : (string) $newRaw;

            if (in_array($field, ['clock_in_time', 'clock_out_time'], true)) {
                if ($oldLabel !== 'empty') {
                    try {
                        $oldLabel = Carbon::parse($oldLabel, 'UTC')->setTimezone($tz)->format('h:i:s A');
                    } catch (\Throwable) {
                    }
                }
                if ($newLabel !== 'empty') {
                    try {
                        $newLabel = Carbon::parse($newLabel, 'UTC')->setTimezone($tz)->format('h:i:s A');
                    } catch (\Throwable) {
                    }
                }
            } elseif (in_array($field, ['late', 'half_day'], true)) {
                $oldLabel = in_array((string) $oldRaw, ['1', 'yes', 'true'], true) ? 'Yes' : 'No';
                $newLabel = in_array((string) $newRaw, ['1', 'yes', 'true'], true) ? 'Yes' : 'No';
            }

            $result[] = [
                'field' => ucwords(str_replace('_', ' ', (string) $field)),
                'old' => $oldLabel,
                'new' => $newLabel,
            ];
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $oldValues
     * @param  array<string, mixed>  $newValues
     * @return array<string, array{old: mixed, new: mixed}>
     */
    public function computeDiff(array $oldValues, array $newValues): array
    {
        $ignore = ['id', 'created_at', 'updated_at'];
        $diff = [];
        foreach ($newValues as $k => $v) {
            if (in_array($k, $ignore, true)) {
                continue;
            }
            $oldVal = $oldValues[$k] ?? null;
            if ((string) $oldVal !== (string) $v) {
                $diff[$k] = ['old' => $oldVal, 'new' => $v];
            }
        }
        return $diff;
    }

    public function formatTime12(?string $time): string
    {
        if (!$time) {
            return '—';
        }
        try {
            return Carbon::parse($time)->format('h:i A');
        } catch (\Throwable) {
            return $time;
        }
    }

    /**
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     * @param  array<string, mixed>|null  $changedFields
     */
    public function logAudit(
        Attendance $attendance,
        string $action,
        ?int $performedBy,
        ?string $ipAddress,
        ?string $reason,
        ?array $oldValues,
        ?array $newValues,
        ?array $changedFields
    ): void {
        AttendanceAuditLog::create([
            'attendance_id' => $attendance->id,
            'user_id' => $attendance->user_id,
            'performed_by' => $performedBy,
            'ip_address' => $ipAddress,
            'action' => $action,
            'source' => $attendance->source ?? 'manual_admin',
            'reason' => $reason,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'changed_fields' => $changedFields,
        ]);
    }
}
