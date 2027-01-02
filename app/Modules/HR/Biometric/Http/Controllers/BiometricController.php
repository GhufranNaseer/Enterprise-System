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
        $deviceSn = (string) $request->input('device_sn', 'all');
        $date = (string) $request->input('date', '');
        $hideEmpty = filter_var($request->input('hide_empty', false), FILTER_VALIDATE_BOOLEAN);
        $syncType = (string) $request->input('sync_type', 'all');
        $historyStatus = (string) $request->input('history_status', 'all');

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
        if ($deviceSn !== 'all' && $deviceSn !== '') {
            $rawLogsQuery->where('device_sn', $deviceSn);
        }
        if ($date !== '') {
            $rawLogsQuery->whereDate('punch_time', $date);
        }

        $rawLogs = $rawLogsQuery->paginate(25, ['*'], 'logs_page')->withQueryString();

        $syncHistoriesQuery = BiometricSyncHistory::query()
            ->with(['device:id,name,serial_number'])
            ->orderByDesc('created_at');
        if ($hideEmpty) {
            $syncHistoriesQuery->where('records_fetched', '>', 0);
        }
        if ($syncType !== 'all' && $syncType !== '') {
            $syncHistoriesQuery->where('sync_type', $syncType);
        }
        if ($historyStatus !== 'all' && $historyStatus !== '') {
            $syncHistoriesQuery->where('status', $historyStatus);
        }
        $syncHistories = $syncHistoriesQuery->paginate(25, ['*'], 'history_page')->withQueryString();

        $commands = BiometricCommand::query()
            ->with(['device:id,name,serial_number'])
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $errorLogs = \App\Modules\HR\Biometric\Models\BiometricErrorLog::query()
            ->orderByDesc('created_at')
            ->paginate(25, ['*'], 'errors_page')
            ->withQueryString();

        $mappedByBioId = $mappings->keyBy('biometric_user_id');
        $machineUsers = BiometricRawLog::query()
            ->selectRaw('biometric_user_id, device_sn, COUNT(*) as punch_count, MAX(punch_time) as last_punch')
            ->groupBy('biometric_user_id', 'device_sn')
            ->orderByDesc('last_punch')
            ->paginate(25, ['*'], 'mu_page')
            ->withQueryString()
            ->through(function ($mu) use ($mappedByBioId) {
                $m = $mappedByBioId->get($mu->biometric_user_id);
                return [
                    'biometric_user_id' => $mu->biometric_user_id,
                    'device_sn' => $mu->device_sn,
                    'punch_count' => $mu->punch_count,
                    'last_punch' => $mu->last_punch,
                    'is_mapped' => (bool) $m,
                    'mapped_user_name' => $m?->user?->name,
                    'mapping_id' => $m?->id,
                ];
            });

        $totalMu = BiometricRawLog::distinct('biometric_user_id')->count('biometric_user_id');
        $mappedMu = $mappings->count();
        $mappingStats = [
            'total' => $totalMu,
            'mapped' => $mappedMu,
            'unmapped' => max(0, $totalMu - $mappedMu),
            'rate' => $totalMu > 0 ? round(($mappedMu / $totalMu) * 100, 1) : 0,
        ];

        $mappedUserIds = $mappings->pluck('user_id')->all();
        $unmappedEmployees = fn () => User::where('status', 'active')
            ->whereNotIn('id', $mappedUserIds)
            ->select('id', 'name', 'email')
            ->orderBy('name')
            ->get();

        $reportRows = \App\Modules\HR\Attendance\Models\Attendance::query()
            ->with('user:id,name')
            ->where(function ($q) {
                $q->where('clock_in_ip', 'like', 'biometric:%')
                  ->orWhereIn('id', \App\Modules\HR\Biometric\Models\BiometricProcessedAttendance::select('attendance_id'));
            })
            ->when($request->input('report_date'), fn ($q, $d) => $q->whereDate('clock_in_time', $d))
            ->when($request->input('report_user_id'), fn ($q, $uid) => $q->where('user_id', $uid))
            ->orderByDesc('clock_in_time')
            ->paginate(25, ['*'], 'report_page')
            ->withQueryString()
            ->through(function ($a) {
                $in = \Carbon\Carbon::parse($a->clock_in_time);
                $out = $a->clock_out_time ? \Carbon\Carbon::parse($a->clock_out_time) : null;
                $mins = $out ? $in->diffInMinutes($out) : 0;
                return [
                    'id' => $a->id,
                    'date' => $in->format('Y-m-d'),
                    'employee' => $a->user?->name ?? 'Unknown',
                    'punch_in' => $in->format('H:i:s'),
                    'punch_out' => $out ? $out->format('H:i:s') : '-',
                    'duration' => $out ? sprintf('%dh %02dm', intdiv($mins, 60), $mins % 60) : '-',
                    'late' => (bool) ($a->late ?? false),
                    'half_day' => (bool) ($a->half_day ?? false),
                ];
            });

        $stats = [
            'totalDevices' => $devices->count(),
            'activeDevices' => $devices->where('is_active', true)->count(),
            'totalMappings' => $mappings->count(),
            'pendingLogs' => BiometricRawLog::where('status', 'pending')->count(),
            'failedLogs' => BiometricRawLog::where('status', 'failed')->count(),
            'processedToday' => BiometricRawLog::where('status', 'processed')->whereDate('punch_time', today())->count(),
        ];

        $user = $request->user();
        $can = [
            'view_dashboard' => $user->can('view_biometric_dashboard'),
            'view_devices' => $user->can('view_biometric_devices'),
            'manage_devices' => $user->can('manage_biometric_devices'),
            'view_mappings' => $user->can('view_biometric_mappings'),
            'manage_mappings' => $user->can('manage_biometric_mappings'),
            'view_logs' => $user->can('view_biometric_logs'),
            'reprocess_logs' => $user->can('reprocess_biometric_logs'),
            'view_history' => $user->can('view_biometric_history'),
            'view_commands' => $user->can('view_biometric_commands'),
            'manage_commands' => $user->can('manage_biometric_commands'),
            'view_reports' => $user->can('view_biometric_reports'),
            'export_reports' => $user->can('export_biometric_reports'),
        ];

        return Inertia::render('HR/Biometric/Index', [
            'activeTab' => $tab,
            'stats' => $stats,
            'devices' => $devices,
            'mappings' => $mappings,
            'machineUsers' => $machineUsers,
            'mappingStats' => $mappingStats,
            'unmappedEmployees' => $unmappedEmployees,
            'reportRows' => $reportRows,
            'rawLogs' => $rawLogs,
            'syncHistories' => $syncHistories,
            'commands' => $commands,
            'errorLogs' => $errorLogs,
            'can' => $can,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'device_sn' => $deviceSn,
                'date' => $date,
                'hide_empty' => $hideEmpty,
                'sync_type' => $syncType,
                'history_status' => $historyStatus,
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

    public function retryCommand(int $id): RedirectResponse
    {
        $cmd = BiometricCommand::findOrFail($id);
        $cmd->update(['status' => 'pending', 'sent_at' => now()]);
        return back()->with('success', "Command #{$cmd->id} queued for retry.");
    }

    public function cancelCommand(int $id): RedirectResponse
    {
        $cmd = BiometricCommand::findOrFail($id);
        $cmd->update(['status' => 'cancelled']);
        return back()->with('success', "Command #{$cmd->id} cancelled.");
    }

    public function exportReports(Request $request)
    {
        $logs = BiometricRawLog::with('user:id,name')
            ->orderByDesc('punch_time')
            ->limit(1000)
            ->get();

        return response()->streamDownload(function () use ($logs) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Device SN', 'Biometric User ID', 'Employee', 'Punch Time', 'State', 'Status']);
            foreach ($logs as $log) {
                fputcsv($out, [
                    $log->id,
                    $log->device_sn,
                    $log->biometric_user_id,
                    $log->user?->name ?? 'Unmapped',
                    $log->punch_time,
                    $log->state,
                    $log->status,
                ]);
            }
            fclose($out);
        }, 'biometric-report-' . now()->format('Y-m-d') . '.csv');
    }
}
