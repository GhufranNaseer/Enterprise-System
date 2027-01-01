<?php

namespace App\Modules\HR\Biometric\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricDeviceHeartbeat;
use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Services\BiometricProcessingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function handle(Request $request, BiometricProcessingService $service): JsonResponse
    {
        $data = $request->validate([
            'device_sn' => 'required|string|max:100',
            'biometric_user_id' => 'required|string|max:64',
            'punch_time' => 'required|date',
            'state' => 'nullable|string|max:32',
        ]);

        $device = BiometricDevice::where('serial_number', $data['device_sn'])->first();
        if ($device) {
            BiometricDeviceHeartbeat::create([
                'biometric_device_id' => $device->id,
                'last_seen' => now(),
                'server_time' => now(),
                'payload' => $request->all(),
            ]);
            $device->update(['last_sync_at' => now()]);
        }

        $log = BiometricRawLog::create([
            'device_sn' => $data['device_sn'],
            'biometric_user_id' => $data['biometric_user_id'],
            'punch_time' => $data['punch_time'],
            'state' => $data['state'] ?? 'check_in',
            'status' => 'pending',
        ]);

        $processed = $service->processRawLog($log);

        return response()->json([
            'success' => true,
            'log_id' => $log->id,
            'processed' => $processed,
        ], 201);
    }
}
