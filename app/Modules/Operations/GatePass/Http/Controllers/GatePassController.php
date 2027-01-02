<?php

namespace App\Modules\Operations\GatePass\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\Operations\GatePass\Http\Requests\StoreGatePassRequest;
use App\Modules\Operations\GatePass\Models\GatePassApprovalLog;
use App\Modules\Operations\GatePass\Models\GatePassItem;
use App\Modules\Operations\GatePass\Models\GatePassRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class GatePassController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', 'all');
        $type = (string) $request->input('type', 'all');
        $returnType = (string) $request->input('return_type', 'all');
        $dateFrom = (string) $request->input('date_from', '');
        $dateTo = (string) $request->input('date_to', '');

        $user = $request->user();
        $scope = method_exists($user, 'getPermissionScope') ? $user->getPermissionScope('view_gate_pass') : 'all';

        $query = GatePassRequest::query()
            ->with(['requester:id,name,email,image', 'department:id,name'])
            ->withCount('items')
            ->orderByDesc('id');

        if ($scope === 'owned' || $scope === 'added') {
            $query->where('user_id', $user->id);
        } elseif ($scope === 'none') {
            $query->whereRaw('1 = 0');
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('request_number', 'like', "%{$search}%")
                  ->orWhere('purpose', 'like', "%{$search}%")
                  ->orWhereHas('requester', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }
        if ($status !== 'all' && $status !== '') {
            $query->where('status', $status);
        }
        if ($type !== 'all' && $type !== '') {
            $query->where('type', $type);
        }
        if ($returnType !== 'all' && $returnType !== '') {
            $query->where('return_type', $returnType);
        }
        if ($dateFrom !== '') {
            $query->whereDate('request_date', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('request_date', '<=', $dateTo);
        }

        $gatePasses = $query->paginate(25)->withQueryString();

        $kpis = [
            'total' => GatePassRequest::count(),
            'pending' => GatePassRequest::whereIn('status', ['pending', 'pending_hod', 'pending_store', 'pending_security'])->count(),
            'open' => GatePassRequest::where('status', 'open')->count(),
            'completed' => GatePassRequest::where('status', 'completed')->count(),
            'rejected' => GatePassRequest::where('status', 'rejected')->count(),
        ];

        return Inertia::render('Operations/GatePass/Index', [
            'gatePasses' => $gatePasses,
            'kpis' => $kpis,
            'filters' => compact('search', 'status', 'type', 'returnType', 'dateFrom', 'dateTo'),
            'can' => [
                'add' => $user->can('add_gate_pass'),
                'edit' => $user->can('edit_gate_pass'),
                'delete' => $user->can('delete_gate_pass'),
                'reports' => $user->can('view_gate_pass_reports'),
            ],
            'options' => fn () => [
                'departments' => Department::orderBy('name')->get(['id', 'name']),
                'employees' => User::where('status', 'active')->select('id', 'name', 'email', 'image')->orderBy('name')->get(),
                'nextNumberOut' => 'GP-OUT-' . now()->format('Y') . '-' . str_pad((string) (GatePassRequest::count() + 1), 4, '0', STR_PAD_LEFT),
                'nextNumberIn' => 'GP-IN-' . now()->format('Y') . '-' . str_pad((string) (GatePassRequest::count() + 1), 4, '0', STR_PAD_LEFT),
            ],
        ]);
    }

    public function store(StoreGatePassRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $gp = DB::transaction(function () use ($data, $request) {
            $prefix = str_starts_with($data['type'], 'in') ? 'GP-IN-' : 'GP-OUT-';
            $gp = GatePassRequest::create([
                'user_id' => $request->user()->id,
                'department_id' => $data['department_id'] ?? null,
                'request_number' => $prefix . now()->format('Y') . '-' . strtoupper(Str::random(4)),
                'request_date' => $data['request_date'],
                'type' => $data['type'] === 'inward' ? 'in' : ($data['type'] === 'outward' ? 'out' : $data['type']),
                'return_type' => $data['return_type'] === 'non_returnable' ? 'non-returnable' : $data['return_type'],
                'purpose' => $data['purpose'],
                'from_location' => $data['from_location'] ?? null,
                'to_location' => $data['to_location'] ?? null,
                'vehicle_number' => $data['vehicle_number'] ?? null,
                'driver_name' => $data['driver_name'] ?? null,
                'expected_return_date' => $data['expected_return_date'] ?? null,
                'status' => 'pending_hod',
                'qr_code' => Str::random(32),
                'remarks' => $data['remarks'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                GatePassItem::create([
                    'gate_pass_request_id' => $gp->id,
                    'item_name' => $item['item_name'],
                    'quantity' => $item['quantity'],
                    'unit' => $item['unit'] ?? 'pcs',
                    'serial_number' => $item['serial_number'] ?? null,
                    'condition' => $item['condition'] ?? 'good',
                ]);
            }

            GatePassApprovalLog::create([
                'gate_pass_request_id' => $gp->id,
                'user_id' => $request->user()->id,
                'action' => 'created',
                'remarks' => 'Gate Pass request submitted.',
                'ip_address' => $request->ip(),
            ]);

            return $gp;
        });

        return back()->with('success', "Gate Pass {$gp->request_number} created.");
    }

    public function show(Request $request, int $id): Response
    {
        $gp = GatePassRequest::with([
            'requester:id,name,email,image',
            'department:id,name',
            'items',
            'approvalLogs.user:id,name',
            'returns.receiver:id,name',
            'attachments',
        ])->findOrFail($id);

        $user = $request->user();

        return Inertia::render('Operations/GatePass/Show', [
            'gatePass' => $gp,
            'can' => [
                'approve' => $user->can('approve_gate_pass'),
                'authorize' => $user->can('authorize_gate_pass'),
                'verify' => $user->can('verify_gate_pass'),
                'edit' => $user->can('edit_gate_pass'),
                'delete' => $user->can('delete_gate_pass'),
            ],
        ]);
    }

    public function print(int $id): Response
    {
        $gp = GatePassRequest::with(['requester:id,name,email', 'department:id,name', 'items'])->findOrFail($id);
        return Inertia::render('Operations/GatePass/Print', ['gatePass' => $gp]);
    }

    public function update(StoreGatePassRequest $request, int $id): RedirectResponse
    {
        $gatePass = GatePassRequest::findOrFail($id);

        if (!in_array($gatePass->status, ['pending_hod', 'rejected_hod', 'rejected_store', 'rejected_security'], true)) {
            return back()->withErrors(['status' => 'Only pending or rejected gate passes can be edited.']);
        }

        $data = $request->validated();

        DB::transaction(function () use ($gatePass, $data) {
            $gatePass->update([
                'type' => $data['type'],
                'return_type' => $data['return_type'],
                'request_date' => $data['request_date'],
                'expected_return_date' => $data['return_type'] === 'returnable' ? ($data['expected_return_date'] ?? null) : null,
                'department_id' => $data['department_id'] ?? null,
                'from_location' => $data['from_location'] ?? null,
                'to_location' => $data['to_location'] ?? null,
                'vehicle_number' => $data['vehicle_number'] ?? null,
                'driver_name' => $data['driver_name'] ?? null,
                'purpose' => $data['purpose'],
                'remarks' => $data['remarks'] ?? null,
            ]);

            $gatePass->items()->delete();
            foreach ($data['items'] as $item) {
                $gatePass->items()->create([
                    'item_name' => $item['item_name'],
                    'quantity' => $item['quantity'],
                    'unit' => $item['unit'] ?? null,
                    'serial_number' => $item['serial_number'] ?? null,
                    'asset_tag' => $item['asset_tag'] ?? null,
                    'condition' => $item['condition'] ?? 'Good',
                    'remarks' => $item['remarks'] ?? null,
                ]);
            }
        });

        return back()->with('success', 'Gate Pass updated.');
    }

    public function uploadAttachment(Request $request, int $id): RedirectResponse
    {
        $gatePass = GatePassRequest::findOrFail($id);
        $request->validate(['file' => ['required', 'file', 'max:10240']]);

        $file = $request->file('file');
        $hashName = $file->store('gate-pass', 'public');

        $gatePass->attachments()->create([
            'user_id' => $request->user()->id,
            'filename' => $file->getClientOriginalName(),
            'hashname' => $hashName,
            'size' => (string) $file->getSize(),
        ]);

        return back()->with('success', 'Attachment uploaded.');
    }

    public function downloadAttachment(\App\Modules\Operations\GatePass\Models\GatePassAttachment $attachment)
    {
        $path = storage_path('app/public/' . $attachment->hashname);
        abort_unless(file_exists($path), 404, 'Attachment file not found.');

        return response()->download($path, $attachment->filename);
    }

    public function destroy(int $id): RedirectResponse
    {
        GatePassRequest::findOrFail($id)->delete();
        return redirect('/gate-pass')->with('success', 'Gate Pass deleted.');
    }
}
