<?php

namespace App\Modules\HR\Biometric\Services;

use App\Modules\HR\Biometric\Models\BiometricRawLog;
use Carbon\Carbon;

class DebounceService
{
    public function isDuplicate(string $deviceSn, string $biometricUserId, string $punchTime, ?int $excludeLogId = null): bool
    {
        $seconds = (int) config('biometric.debounce_seconds', 120);
        if ($seconds <= 0) {
            return false;
        }

        $time = Carbon::parse($punchTime);

        return BiometricRawLog::query()
            ->where('device_sn', $deviceSn)
            ->where('biometric_user_id', $biometricUserId)
            ->where('status', 'processed')
            ->when($excludeLogId, fn ($q) => $q->where('id', '!=', $excludeLogId))
            ->whereBetween('punch_time', [
                $time->copy()->subSeconds($seconds),
                $time->copy()->addSeconds($seconds),
            ])
            ->exists();
    }
}
