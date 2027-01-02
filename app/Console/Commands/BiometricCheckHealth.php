<?php

namespace App\Console\Commands;

use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Services\MiddlewareClient;
use Illuminate\Console\Command;

class BiometricCheckHealth extends Command
{
    protected $signature = 'biometric:check-health';
    protected $description = 'Check biometric middleware and device health';

    public function handle(MiddlewareClient $client): int
    {
        $ping = $client->ping();
        $this->info('Middleware: ' . $ping['message']);
        $devices = BiometricDevice::where('is_active', true)->get();
        foreach ($devices as $d) {
            $this->line(" - {$d->name} ({$d->serial_number}) IP: {$d->ip_address}:{$d->port}");
        }
        return self::SUCCESS;
    }
}
