<?php

namespace App\Console\Commands;

use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Services\BiometricProcessingService;
use Illuminate\Console\Command;

class BiometricReconcileAttendance extends Command
{
    protected $signature = 'biometric:reconcile-attendance {--date= : Date (Y-m-d) to reconcile}';
    protected $description = 'Reconcile biometric raw logs against attendance records for a given date';

    public function handle(BiometricProcessingService $service): int
    {
        $date = $this->option('date') ?: today()->toDateString();
        $logs = BiometricRawLog::whereDate('punch_time', $date)->where('status', '!=', 'processed')->get();
        $ok = 0;
        foreach ($logs as $log) {
            if ($service->processRawLog($log)) {
                $ok++;
            }
        }
        $this->info("Reconciled {$ok}/{$logs->count()} logs for {$date}.");
        return self::SUCCESS;
    }
}
