<?php

namespace App\Modules\HR\Biometric\Services;

use Illuminate\Support\Facades\Http;

class MiddlewareClient
{
    public function ping(): array
    {
        $url = rtrim((string) config('biometric.middleware_url'), '/');
        if ($url === '') {
            return ['ok' => false, 'message' => 'Middleware URL not configured.'];
        }

        try {
            $res = Http::timeout(3)
                ->withToken((string) config('biometric.middleware_token'))
                ->get("{$url}/health");

            return [
                'ok' => $res->successful(),
                'status' => $res->status(),
                'message' => $res->successful() ? 'Middleware reachable.' : "HTTP {$res->status()}",
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }
}
