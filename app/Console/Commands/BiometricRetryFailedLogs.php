<?php

namespace App\Console\Commands;

use App\Modules\HR\Biometric\Services\BiometricProcessingService;
use Illuminate\Console\Command;

class BiometricRetryFailedLogs extends Command
{
    protected $signature = 'biometric:retry-failed-logs';
    protected $description = 'Retry processing all pending or failed biometric raw logs';

    public function handle(BiometricProcessingService $service): int
    {
        $result = $service->reprocessAll();
        $this->info("Processed: {$result['processed']}, Failed: {$result['failed']} (Total: {$result['total']})");
        return self::SUCCESS;
    }
}
