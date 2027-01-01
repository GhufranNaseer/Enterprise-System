<?php

namespace App\Modules\HR\Biometric\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\HR\Biometric\Http\Requests\StoreBiometricDeviceRequest;
use App\Modules\HR\Biometric\Http\Requests\StoreBiometricMappingRequest;
use App\Modules\HR\Biometric\Http\Requests\UpdateBiometricDeviceRequest;
use App\Modules\HR\Biometric\Models\BiometricCommand;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Models\BiometricSyncHistory;
use App\Modules\HR\Biometric\Models\EmployeeBiometricMapping;
use App\Modules\HR\Biometric\Services\BiometricProcessingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BiometricController extends Controller
{
    public function __construct(private readonly BiometricProcessingService $processingService)
    {
    }

    public function index(Request $request): Response
    {
        $tab = $request->input('tab', 'devices');
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', 'all');

        $devices = BiometricDevice::query()
            ->withCount(['mappings'])
            ->orderBy('name')
            ->get();

        $mappings = EmployeeBiometricMapping::query()
            ->with(['user:id,name,email', 'device:id,name,serial_number'])
            ->orderByDesc('id')
            ->get();

        $rawLogsQuery = BiometricRawLog::query()
            ->with(['user:id,name,email'])
            ->orderByDesc('punch_time');

        if ($search !== '') {
            $rawLogsQuery->where(function ($q) use ($search) {
                $q->where('biometric_user_id', 'like', "%{$search}%")
                  ->orWhere('device_sn', 'like', "%{$search}%")
                  ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }
        if ($status !== 'all' && $status !== '') {
            $rawLogsQuery->where('status', $status);
        }

        $rawLogs = $rawLogsQuery->paginate(30)->withQueryString();

        $syncHistories = BiometricSyncHistory::query()
            ->with(['device:id,name,serial_number'])
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $commands = BiometricCommand::query()
            ->with(['device:id,name,serial_number'])
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        return Inertia::render('HR/Biometric/Index', [
            'activeTab' => $tab,
            'devices' => $devices,
            'mappings' => $mappings,
            'rawLogs' => $rawLogs,
            'syncHistories' => $syncHistories,
            'commands' => $commands,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'employees' => fn () => User::where('status', 'active')
                ->select('id', 'name', 'email')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function storeDevice(StoreBiometricDeviceRequest $request): RedirectResponse
    {
        BiometricDevice::create($request->validated());
        return back()->with('success', 'Biometric device added.');
    }

    public function updateDevice(UpdateBiometricDeviceRequest $request, int $id): RedirectResponse
    {
        $device = BiometricDevice::findOrFail($id);
        $device->update($request->validated());
        return back()->with('success', 'Biometric device updated.');
    }

    public function destroyDevice(int $id): RedirectResponse
    {
        BiometricDevice::findOrFail($id)->delete();
        return back()->with('success', 'Biometric device deleted.');
    }

    public function testConnection(int $id): RedirectResponse
    {
        $device = BiometricDevice::findOrFail($id);
        $result = $this->processingService->testConnection($device);
        return back()->with($result['reachable'] ? 'success' : 'warning', $result['message']);
    }

    public function storeMapping(StoreBiometricMappingRequest $request): RedirectResponse
    {
        EmployeeBiometricMapping::create($request->validated());
        return back()->with('success', 'Employee biometric mapping saved.');
    }

    public function destroyMapping(int $id): RedirectResponse
    {
        EmployeeBiometricMapping::findOrFail($id)->delete();
        return back()->with('success', 'Employee biometric mapping removed.');
    }

    public function syncDevice(int $id): RedirectResponse
    {
        $device = BiometricDevice::findOrFail($id);
        $device->update(['last_sync_at' => now()]);

        $result = $this->processingService->reprocessAll(auth()->id());

        BiometricSyncHistory::create([
            'biometric_device_id' => $device->id,
            'device_sn' => $device->serial_number,
            'records_fetched' => $result['total'],
            'records_processed' => $result['processed'],
            'records_failed' => $result['failed'],
            'status' => 'completed',
            'notes' => 'Manual device sync & log processing triggered.',
        ]);

        return back()->with('success', "Sync completed for {$device->name}: {$result['processed']} processed, {$result['failed']} failed.");
    }

    public function reprocessLog(int $id): RedirectResponse
    {
        $log = BiometricRawLog::findOrFail($id);
        $ok = $this->processingService->processRawLog($log, auth()->id());
        return back()->with($ok ? 'success' : 'error', $ok ? 'Log processed into attendance.' : 'Failed to process log (check employee mapping).');
    }

    public function reprocessAll(): RedirectResponse
    {
        $result = $this->processingService->reprocessAll(auth()->id());
        return back()->with('success', "Reprocessed {$result['total']} logs: {$result['processed']} succeeded, {$result['failed']} failed.");
    }

    public function purgeEmptyHistory(): RedirectResponse
    {
        $deleted = $this->processingService->purgeEmptyHistories();
        return back()->with('success', "Purged {$deleted} empty sync history records.");
    }
}
