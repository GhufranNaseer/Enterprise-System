<?php

namespace App\Modules\HR\Biometric\Services;

use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceAuditLog;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricErrorLog;
use App\Modules\HR\Biometric\Models\BiometricProcessedAttendance;
use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Models\BiometricSyncHistory;
use App\Modules\HR\Biometric\Models\EmployeeBiometricMapping;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class BiometricProcessingService
{
    public function __construct(
        private readonly DebounceService $debounce = new DebounceService(),
        private readonly ShiftWindowResolver $shiftResolver = new ShiftWindowResolver()
    ) {
    }

    public function processRawLog(BiometricRawLog $log, ?int $processedBy = null): bool
    {
        $start = microtime(true);

        if ($this->debounce->isDuplicate($log->device_sn, $log->biometric_user_id, (string) $log->punch_time, $log->id)) {
            $log->update([
                'status' => 'debounced',
                'error_message' => 'Ignored duplicate punch within debounce window.',
            ]);
            return true;
        }

        $userId = $log->user_id;
        if (!$userId) {
            $mapping = EmployeeBiometricMapping::where('biometric_user_id', $log->biometric_user_id)
                ->where('is_active', true)
                ->first();
            $userId = $mapping?->user_id;
        }

        if (!$userId) {
            $log->update([
                'status' => 'failed',
                'error_message' => 'No active employee biometric mapping found.',
            ]);
            BiometricErrorLog::create([
                'biometric_raw_log_id' => $log->id,
                'error_type' => 'unmapped_user',
                'error_message' => "Biometric user ID {$log->biometric_user_id} is not mapped to any employee.",
            ]);
            return false;
        }

        $punchTime = Carbon::parse($log->punch_time);

        DB::transaction(function () use ($log, $userId, $punchTime, $processedBy, $start) {
            $attendance = Attendance::where('user_id', $userId)
                ->whereDate('clock_in_time', $punchTime->toDateString())
                ->first();

            // Overnight shift pairing: check previous day's open clock_in within 18 hours
            if (!$attendance) {
                $attendance = Attendance::where('user_id', $userId)
                    ->whereNull('clock_out_time')
                    ->where('clock_in_time', '>=', $punchTime->copy()->subHours(18))
                    ->where('clock_in_time', '<', $punchTime)
                    ->orderByDesc('clock_in_time')
                    ->first();
            }

            $isCheckOut = in_array(strtolower((string) $log->state), ['check_out', 'out', '1'], true);

            if (!$attendance) {
                $flags = $this->shiftResolver->resolve($userId, $punchTime);
                $attendance = Attendance::create([
                    'user_id' => $userId,
                    'clock_in_time' => $punchTime,
                    'clock_in_ip' => 'biometric:' . $log->device_sn,
                    'working_from' => 'office',
                    'late' => $flags['late'] ? 'yes' : 'no',
                    'half_day' => $flags['half_day'] ? 'yes' : 'no',
                ]);
            } elseif ($isCheckOut || $punchTime->greaterThan($attendance->clock_in_time)) {
                $attendance->update([
                    'clock_out_time' => $punchTime,
                    'clock_out_ip' => 'biometric:' . $log->device_sn,
                ]);
            }

            if (class_exists(AttendanceAuditLog::class)) {
                AttendanceAuditLog::create([
                    'attendance_id' => $attendance->id,
                    'user_id' => $processedBy ?? $userId,
                    'action' => 'biometric_sync',
                    'notes' => "Processed from biometric raw log #{$log->id} (device {$log->device_sn})",
                ]);
            }

            BiometricProcessedAttendance::create([
                'biometric_raw_log_id' => $log->id,
                'attendance_id' => $attendance->id,
                'processed_by' => $processedBy,
                'processing_duration' => (int) round((microtime(true) - $start) * 1000),
            ]);

            $log->update([
                'user_id' => $userId,
                'status' => 'processed',
                'error_message' => null,
            ]);
        });

        return true;
    }

    public function reprocessAll(?int $processedBy = null): array
    {
        $logs = BiometricRawLog::whereIn('status', ['pending', 'failed'])->orderBy('punch_time')->get();
        $processed = 0;
        $failed = 0;

        foreach ($logs as $log) {
            if ($this->processRawLog($log, $processedBy)) {
                $processed++;
            } else {
                $failed++;
            }
        }

        return ['total' => $logs->count(), 'processed' => $processed, 'failed' => $failed];
    }

    public function testConnection(BiometricDevice $device): array
    {
        $reachable = false;
        if ($device->ip_address) {
            $fp = @fsockopen($device->ip_address, 4370, $errno, $errstr, 1);
            if ($fp) {
                $reachable = true;
                fclose($fp);
            }
        }

        $device->update(['last_sync_at' => now()]);

        return [
            'reachable' => $reachable,
            'message' => $reachable
                ? "Device {$device->name} ({$device->ip_address}) is reachable."
                : "Device {$device->name} ({$device->ip_address}) did not respond on port 4370 (offline/local network).",
        ];
    }

    public function purgeEmptyHistories(): int
    {
        return BiometricSyncHistory::where('records_fetched', 0)
            ->where('records_processed', 0)
            ->delete();
    }
}
