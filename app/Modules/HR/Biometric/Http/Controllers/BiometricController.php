<?php

namespace App\Modules\HR\Biometric\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Biometric\Models\BiometricDevice;
use App\Modules\HR\Biometric\Models\BiometricRawLog;
use App\Modules\HR\Biometric\Models\BiometricSyncHistory;
use App\Modules\HR\Biometric\Models\EmployeeBiometricMapping;
use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BiometricController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canView = $isSuper
            || PermissionScope::permission($actor, 'view_attendance') !== 'none'
            || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';

        if (!$canView) {
            abort(403, 'You do not have permission to view biometric devices.');
        }

        $tab = (string) $request->query('tab', 'devices');
        if (!in_array($tab, ['devices', 'mappings', 'raw_logs', 'sync_history'], true)) {
            $tab = 'devices';
        }

        $search = trim((string) $request->query('search', ''));
        $statusFilter = (string) $request->query('status', 'all');
        $tz = AttendancePolicyService::companyTimezone();

        return Inertia::render('HR/Biometric/Index', [
            'tab' => $tab,
            'devices' => BiometricDevice::withCount('mappings')->orderBy('id')->get()->map(fn (BiometricDevice $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'serial_number' => $d->serial_number,
                'ip_address' => $d->ip_address ?? '',
                'location' => $d->location ?? '',
                'purpose' => $d->purpose ?: 'attendance',
                'is_active' => (bool) $d->is_active,
                'mappings_count' => (int) $d->mappings_count,
                'last_heartbeat_label' => $d->last_heartbeat_at?->copy()->setTimezone($tz)->format('d M Y, h:i A') ?? 'Never',
            ])->values()->all(),
            'mappings' => EmployeeBiometricMapping::with(['user:id,name,email,image', 'device:id,name,serial_number'])
                ->orderByDesc('id')
                ->get()
                ->map(fn (EmployeeBiometricMapping $m) => [
                    'id' => $m->id,
                    'user_id' => $m->user_id,
                    'employee_name' => $m->user?->name ?? 'Employee',
                    'biometric_user_id' => $m->biometric_user_id,
                    'biometric_device_id' => $m->biometric_device_id,
                    'device_name' => $m->device?->name ?? 'All Devices',
                    'device_sn' => $m->device_sn ?? $m->device?->serial_number ?? '—',
                    'is_active' => (bool) $m->is_active,
                ])->values()->all(),
            'rawLogs' => BiometricRawLog::with('user:id,name')
                ->when($search !== '', fn ($q) => $q->where('device_sn', 'like', "%{$search}%")->orWhere('biometric_user_id', 'like', "%{$search}%"))
                ->when($statusFilter !== 'all', fn ($q) => $q->where('status', $statusFilter))
                ->orderByDesc('punch_time')
                ->limit(100)
                ->get()
                ->map(fn (BiometricRawLog $l) => [
                    'id' => $l->id,
                    'device_sn' => $l->device_sn,
                    'biometric_user_id' => $l->biometric_user_id,
                    'employee_name' => $l->user?->name ?? 'Unmapped',
                    'punch_time_label' => $l->punch_time?->copy()->setTimezone($tz)->format('d M Y, h:i:s A') ?? '—',
                    'state' => $l->state,
                    'status' => $l->status,
                    'error_message' => $l->error_message,
                ])->values()->all(),
            'syncHistories' => BiometricSyncHistory::with('device:id,name')
                ->orderByDesc('id')
                ->limit(50)
                ->get()
                ->map(fn (BiometricSyncHistory $h) => [
                    'id' => $h->id,
                    'device_name' => $h->device?->name ?? ($h->device_sn ?: 'All Devices'),
                    'records_fetched' => (int) $h->records_fetched,
                    'records_processed' => (int) $h->records_processed,
                    'records_failed' => (int) $h->records_failed,
                    'status' => $h->status,
                    'notes' => $h->notes ?? '',
                    'created_at_label' => $h->created_at?->copy()->setTimezone($tz)->format('d M Y, h:i A') ?? '—',
                ])->values()->all(),
            'employees' => fn () => Employee::with('user:id,name,status')
                ->whereHas('user', fn ($u) => $u->where('status', 'active'))
                ->orderBy('id')
                ->get()
                ->map(fn (Employee $e) => [
                    'id' => $e->user_id,
                    'name' => $e->user?->name ?? 'Employee',
                    'code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                ]),
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
            'can' => [
                'manage' => $isSuper || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all' || PermissionScope::permission($actor, 'add_attendance') === 'all',
            ],
        ]);
    }

    public function storeDevice(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'serial_number' => ['required', 'string', 'max:64', 'unique:biometric_devices,serial_number'],
            'ip_address' => ['nullable', 'string', 'max:45'],
            'location' => ['nullable', 'string', 'max:150'],
            'purpose' => ['nullable', 'in:attendance,gate_pass'],
            'is_active' => ['boolean'],
        ]);

        BiometricDevice::create([
            'name' => trim($validated['name']),
            'serial_number' => trim($validated['serial_number']),
            'ip_address' => $validated['ip_address'] ?? null,
            'location' => $validated['location'] ?? null,
            'purpose' => $validated['purpose'] ?? 'attendance',
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Biometric device registered.');
    }

    public function updateDevice(Request $request, BiometricDevice $device): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'serial_number' => ['required', 'string', 'max:64', 'unique:biometric_devices,serial_number,' . $device->id],
            'ip_address' => ['nullable', 'string', 'max:45'],
            'location' => ['nullable', 'string', 'max:150'],
            'purpose' => ['nullable', 'in:attendance,gate_pass'],
            'is_active' => ['boolean'],
        ]);

        $device->update($validated);

        return back()->with('success', 'Biometric device updated.');
    }

    public function destroyDevice(Request $request, BiometricDevice $device): RedirectResponse
    {
        $this->authorizeManage($request);
        $device->delete();

        return back()->with('success', 'Biometric device removed.');
    }

    public function storeMapping(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'biometric_user_id' => ['required', 'string', 'max:64'],
            'biometric_device_id' => ['nullable', 'integer', 'exists:biometric_devices,id'],
        ]);

        $device = !empty($validated['biometric_device_id']) ? BiometricDevice::find($validated['biometric_device_id']) : null;

        EmployeeBiometricMapping::updateOrCreate(
            [
                'biometric_user_id' => trim($validated['biometric_user_id']),
                'device_sn' => $device?->serial_number,
            ],
            [
                'user_id' => $validated['user_id'],
                'biometric_device_id' => $device?->id,
                'is_active' => true,
            ]
        );

        return back()->with('success', 'Employee biometric mapping saved.');
    }

    public function destroyMapping(Request $request, EmployeeBiometricMapping $mapping): RedirectResponse
    {
        $this->authorizeManage($request);
        $mapping->delete();

        return back()->with('success', 'Biometric mapping removed.');
    }

    public function syncDevice(Request $request, BiometricDevice $device): RedirectResponse
    {
        $this->authorizeManage($request);

        $device->update(['last_heartbeat_at' => now()]);
        BiometricSyncHistory::create([
            'biometric_device_id' => $device->id,
            'device_sn' => $device->serial_number,
            'records_fetched' => 0,
            'records_processed' => 0,
            'records_failed' => 0,
            'status' => 'success',
            'notes' => 'Manual device heartbeat & sync triggered.',
        ]);

        return back()->with('success', "Device '{$device->name}' synced.");
    }

    private function authorizeManage(Request $request): void
    {
        $actor = $request->user();
        $allowed = PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all'
            || PermissionScope::permission($actor, 'add_attendance') === 'all';

        if (!$allowed) {
            abort(403, 'You do not have permission to manage biometric devices.');
        }
    }
}
