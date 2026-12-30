<?php

namespace App\Modules\HR\Leaves\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use App\Modules\HR\Leaves\Services\LeaveWorkflowService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LeaveController extends Controller
{
    public function __construct(
        private readonly LeaveBalanceService $balances,
        private readonly LeaveWorkflowService $workflow,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $leaveTypeId = (string) $request->query('leave_type_id', 'all');
        $employeeId = (string) $request->query('employee_id', 'all');
        $startDate = (string) $request->query('start_date', '');
        $endDate = (string) $request->query('end_date', '');
        $reportingTeam = $request->query('reporting_team') === '1';
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $query = Leave::query()
            ->with([
                'user:id,name,image',
                'user.employee:id,user_id,employee_code,department_id,designation_id,reporting_manager_id',
                'user.employee.department:id,name',
                'leaveType:id,name,color,paid,show_counter_on_create',
                'approver:id,name',
            ]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('reason', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }

        if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
            $query->where('status', $status);
        }

        if ($leaveTypeId !== 'all' && is_numeric($leaveTypeId)) {
            $query->where('leave_type_id', (int) $leaveTypeId);
        }

        if ($employeeId !== 'all' && is_numeric($employeeId)) {
            $query->where('user_id', (int) $employeeId);
        }

        if ($startDate !== '') {
            $query->whereDate('leave_date', '>=', $startDate);
        }

        if ($endDate !== '') {
            $query->whereDate('leave_date', '<=', $endDate);
        }

        if ($reportingTeam && $request->user()) {
            $query->whereHas('user.employee', fn ($e) => $e->where('reporting_manager_id', $request->user()->id));
        }

        $leaves = $query->orderByDesc('leave_date')->orderByDesc('id')->paginate($perPage)->withQueryString()->through(fn (Leave $l) => [
            'id' => $l->id,
            'user_id' => $l->user_id,
            'employee' => $l->user?->name ?? 'Unknown',
            'employee_code' => $l->user?->employee?->employee_code ?? ('EMP-' . $l->user_id),
            'department' => $l->user?->employee?->department?->name ?? '—',
            'leave_type_id' => $l->leave_type_id,
            'leave_type' => $l->leaveType?->name ?? '—',
            'leave_color' => $l->leaveType?->color ?? '#2563eb',
            'paid' => (bool) ($l->leaveType?->paid ?? $l->paid),
            'duration' => $l->duration,
            'half_day_type' => $l->half_day_type,
            'leave_date' => $l->leave_date?->format('Y-m-d') ?? '',
            'leave_date_label' => $l->leave_date?->format('d M Y') ?? '—',
            'reason' => $l->reason ?? '',
            'status' => $l->status,
            'approve_reason' => $l->approve_reason,
            'reject_reason' => $l->reject_reason,
            'approver' => $l->approver?->name ?? '—',
            'group_token' => $l->group_token,
        ]);

        return Inertia::render('HR/Leaves/Index', [
            'leaves' => $leaves,
            'stats' => [
                'total' => Leave::count(),
                'approved' => Leave::where('status', 'approved')->count(),
                'pending' => Leave::where('status', 'pending')->count(),
                'rejected' => Leave::where('status', 'rejected')->count(),
            ],
            'filters' => [
                'search' => $search,
                'status' => $status,
                'leave_type_id' => $leaveTypeId,
                'employee_id' => $employeeId,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'reporting_team' => $reportingTeam,
                'per_page' => $perPage,
            ],
            'employees' => User::where('is_employee', true)
                ->with('employee:id,user_id,employee_code')
                ->orderBy('name')
                ->get(['id', 'name', 'image'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'code' => $u->employee?->employee_code ?? ('EMP-' . $u->id),
                    'image_url' => $u->image_url,
                    'initials' => $u->initials,
                ]),
            'leaveTypes' => LeaveType::orderBy('id')->get(['id', 'name', 'color', 'paid', 'show_counter_on_create']),
        ]);
    }

    public function quotas(Request $request, int $userId): JsonResponse
    {
        $refDate = $request->query('date') ? (string) $request->query('date') : null;
        $excludeId = $request->query('exclude_id') ? (int) $request->query('exclude_id') : null;

        $items = array_map(function (array $row) {
            unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
            return $row;
        }, $this->balances->forUser($userId, $refDate, $excludeId));

        return response()->json(['quotas' => $items]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
            'leave_type_id' => 'required|exists:leave_types,id',
            'duration' => 'required|in:single,multiple,first_half,second_half',
            'leave_date' => 'required_unless:duration,multiple|nullable|date',
            'multi_start_date' => 'required_if:duration,multiple|nullable|date',
            'multi_end_date' => 'required_if:duration,multiple|nullable|date',
            'status' => 'nullable|in:pending,approved',
            'reason' => 'required|string|max:2000',
        ]);

        $this->workflow->create($validated, $request->user()?->id);

        return back()->with('success', 'Leave request created successfully.');
    }

    public function approve(Request $request, Leave $leave): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => 'nullable|string|max:1000',
        ]);

        $this->workflow->approve($leave, $request->user()?->id, $validated['reason'] ?? null);

        return back()->with('success', 'Leave request approved.');
    }

    public function reject(Request $request, Leave $leave): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => 'nullable|string|max:1000',
        ]);

        $this->workflow->reject($leave, $request->user()?->id, $validated['reason'] ?? null);

        return back()->with('success', 'Leave request rejected.');
    }

    public function update(Request $request, Leave $leave): RedirectResponse
    {
        $validated = $request->validate([
            'leave_type_id' => 'required|exists:leave_types,id',
            'leave_date' => 'required|date',
            'status' => 'required|in:pending,approved,rejected',
            'reason' => 'required|string|max:2000',
            'reject_reason' => 'nullable|string|max:1000',
        ]);

        $leave->update([
            'leave_type_id' => $validated['leave_type_id'],
            'leave_date' => $validated['leave_date'],
            'status' => $validated['status'],
            'reason' => $validated['reason'],
            'reject_reason' => $validated['status'] === 'rejected' ? ($validated['reject_reason'] ?? null) : null,
        ]);

        return back()->with('success', 'Leave request updated.');
    }

    public function export(Request $request): StreamedResponse
    {
        $leaves = Leave::query()
            ->with(['user:id,name', 'user.employee.department:id,name', 'leaveType:id,name', 'approver:id,name'])
            ->when($request->query('status') && $request->query('status') !== 'all', fn ($q) => $q->where('status', $request->query('status')))
            ->when($request->query('start_date'), fn ($q) => $q->whereDate('leave_date', '>=', $request->query('start_date')))
            ->when($request->query('end_date'), fn ($q) => $q->whereDate('leave_date', '<=', $request->query('end_date')))
            ->orderByDesc('leave_date')
            ->get();

        return response()->streamDownload(function () use ($leaves) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Employee', 'Department', 'Leave Type', 'Date', 'Duration', 'Status', 'Approver', 'Reason']);
            foreach ($leaves as $l) {
                fputcsv($out, [
                    $l->id,
                    $l->user?->name,
                    $l->user?->employee?->department?->name,
                    $l->leaveType?->name,
                    $l->leave_date?->format('Y-m-d'),
                    $l->duration,
                    $l->status,
                    $l->approver?->name,
                    $l->reason,
                ]);
            }
            fclose($out);
        }, 'leaves-export-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    public function destroy(Leave $leave): RedirectResponse
    {
        $leave->delete();

        return back()->with('success', 'Leave record deleted.');
    }
}
