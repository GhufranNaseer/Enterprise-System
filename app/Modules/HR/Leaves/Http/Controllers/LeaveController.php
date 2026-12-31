<?php

namespace App\Modules\HR\Leaves\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveAttachment;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use App\Modules\HR\Leaves\Services\LeaveWorkflowService;
use Carbon\Carbon;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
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
        $view = (string) $request->query('view', 'list'); // list | personal | calendar
        if (!in_array($view, ['list', 'personal', 'calendar'], true)) {
            $view = 'list';
        }

        $now = now();
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        if ($month < 1 || $month > 12) {
            $month = $now->month;
        }
        if ($year < 2000 || $year > 2100) {
            $year = $now->year;
        }

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        if (!in_array($status, ['all', 'pending', 'approved', 'rejected'], true)) {
            $status = 'all';
        }
        $leaveTypeId = (string) $request->query('leave_type_id', 'all');
        $employeeId = (string) $request->query('employee_id', 'all');
        $startDate = trim((string) $request->query('start_date', ''));
        $endDate = trim((string) $request->query('end_date', ''));
        $reportingTeam = in_array((string) $request->query('reporting_team', '0'), ['1', 'true', 'yes'], true);

        $sortBy = (string) $request->query('sort', 'leave_date');
        if (!in_array($sortBy, ['leave_date', 'employee', 'duration', 'status', 'approved_by', 'leave_type', 'paid'], true)) {
            $sortBy = 'leave_date';
        }
        $sortDir = strtolower((string) $request->query('dir', 'desc')) === 'asc' ? 'asc' : 'desc';

        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $viewScope = PermissionScope::permission($actor, 'view_leave');
        $addScope = PermissionScope::permission($actor, 'add_leave');
        $editScope = PermissionScope::permission($actor, 'edit_leave');
        $deleteScope = PermissionScope::permission($actor, 'delete_leave');
        $canGlobalApprove = $isSuper || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all';
        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');

        $managedUserIds = $actor
            ? Employee::where('reporting_manager_id', $actor->id)->pluck('user_id')->map(fn ($id) => (int) $id)->all()
            : [];
        $managedLookup = array_flip($managedUserIds);

        $reportingTeamCount = !empty($managedUserIds)
            ? User::whereIn('id', $managedUserIds)->where('status', 'active')->count()
            : 0;

        $filtersBag = [
            'view' => $view,
            'search' => $search,
            'status' => $status,
            'leave_type_id' => $leaveTypeId,
            'employee_id' => $employeeId,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'reporting_team' => $reportingTeam,
        ];

        // 1. Grouped request KPI counts (excludes status filter so clicking status KPI cards toggles status filter)
        $statsBase = $this->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, false);
        $statsRows = $statsBase->select(['leaves.id', 'leaves.group_token', 'leaves.duration', 'leaves.status'])->get();

        $seenGroups = ['total' => [], 'pending' => [], 'approved' => [], 'rejected' => []];
        foreach ($statsRows as $sr) {
            $key = ($sr->duration === 'multiple' && !empty($sr->group_token))
                ? 'g_' . $sr->group_token
                : 's_' . $sr->id;
            $seenGroups['total'][$key] = true;
            if (isset($seenGroups[$sr->status])) {
                $seenGroups[$sr->status][$key] = true;
            }
        }
        $stats = [
            'total' => count($seenGroups['total']),
            'approved' => count($seenGroups['approved']),
            'pending' => count($seenGroups['pending']),
            'rejected' => count($seenGroups['rejected']),
        ];

        // 2. Calendar View data (day-by-day individual leave rows for the selected month)
        $calendarLeaves = [];
        if ($view === 'calendar') {
            $startOfMonth = Carbon::createFromDate($year, $month, 1)->startOfDay();
            $endOfMonth = $startOfMonth->copy()->endOfMonth()->endOfDay();
            $calIds = $this->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
                ->whereBetween('leaves.leave_date', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
                ->orderBy('leaves.leave_date')
                ->pluck('leaves.id')
                ->all();

            if (!empty($calIds)) {
                $calendarLeaves = Leave::with(['user:id,name,email,image', 'leaveType:id,name,color'])
                    ->whereIn('id', $calIds)
                    ->orderBy('leave_date')
                    ->get()
                    ->map(fn (Leave $l) => [
                        'id' => $l->id,
                        'user_id' => $l->user_id,
                        'employee' => $l->user?->name ?? 'Unknown',
                        'leave_type' => $l->leaveType?->name ?? '—',
                        'leave_color' => $l->leaveType?->color ?? '#2563eb',
                        'leave_date' => $l->leave_date?->format('Y-m-d') ?? '',
                        'duration' => $l->duration,
                        'status' => $l->status,
                        'reason' => $l->reason ?? '',
                        'group_token' => $l->group_token,
                    ])
                    ->values()
                    ->all();
            }
        }

        // 3. Grouped & Sorted Paginated Table Query (100% compatible with MySQL ONLY_FULL_GROUP_BY & SQLite)
        $groupExpr = "CASE WHEN leaves.duration = 'multiple' AND leaves.group_token IS NOT NULL AND leaves.group_token != '' THEN leaves.group_token ELSE NULL END";
        $singleExpr = "CASE WHEN leaves.duration = 'multiple' AND leaves.group_token IS NOT NULL AND leaves.group_token != '' THEN 0 ELSE leaves.id END";

        $groupedQuery = $this->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
            ->selectRaw("
                MIN(leaves.id) as rep_id,
                COUNT(*) as group_count,
                MIN(leaves.leave_date) as min_leave_date,
                MAX(leaves.leave_date) as max_leave_date,
                SUM(CASE WHEN leaves.status = 'pending' THEN 1 ELSE 0 END) as pending_in_group,
                MAX(users.name) as sort_employee,
                MAX(leaves.duration) as sort_duration,
                MAX(leaves.status) as sort_status,
                MAX(approver.name) as sort_approver,
                MAX(leave_types.name) as sort_leave_type,
                MAX(leave_types.paid) as sort_paid
            ")
            ->groupByRaw("{$groupExpr}, {$singleExpr}");

        $totalFiltered = $status === 'all' ? $stats['total'] : ($stats[$status] ?? 0);
        $currentPage = max(1, (int) $request->query('page', 1));
        $maxPage = max(1, (int) ceil($totalFiltered / $perPage));
        if ($currentPage > $maxPage && $totalFiltered > 0) {
            $currentPage = 1;
        }

        match ($sortBy) {
            'employee' => $groupedQuery->orderBy('sort_employee', $sortDir),
            'duration' => $groupedQuery->orderBy('sort_duration', $sortDir),
            'status' => $groupedQuery->orderBy('sort_status', $sortDir),
            'approved_by' => $groupedQuery->orderBy('sort_approver', $sortDir),
            'leave_type' => $groupedQuery->orderBy('sort_leave_type', $sortDir),
            'paid' => $groupedQuery->orderBy('sort_paid', $sortDir),
            default => $groupedQuery->orderBy('min_leave_date', $sortDir),
        };
        $groupedQuery->orderBy('rep_id', 'desc');

        $groupSlices = $groupedQuery->forPage($currentPage, $perPage)->get();
        $repIds = $groupSlices->pluck('rep_id')->map(fn ($v) => (int) $v)->all();

        $modelsById = !empty($repIds)
            ? Leave::with([
                'user:id,name,email,image',
                'user.employee:id,user_id,employee_code,department_id,designation_id,reporting_manager_id',
                'user.employee.department:id,name',
                'user.employee.designation:id,name',
                'leaveType:id,name,badge_code,color,paid,show_counter_on_create',
                'approver:id,name,email,image',
                'approver.employee:id,user_id,designation_id',
                'approver.employee.designation:id,name',
                'attachments',
            ])->whereIn('id', $repIds)->get()->keyBy('id')
            : collect();

        $todayStr = $now->toDateString();
        $tomorrowStr = $now->copy()->addDay()->toDateString();

        $mappedRows = [];
        foreach ($groupSlices as $slice) {
            /** @var Leave|null $l */
            $l = $modelsById->get((int) $slice->rep_id);
            if (!$l) {
                continue;
            }

            $isMultiple = $l->duration === 'multiple' && !empty($l->group_token) && (int) $slice->group_count > 1;
            $multiCount = (int) $slice->group_count;
            $pendingInGroup = (int) $slice->pending_in_group;

            $isSelf = $actor && (int) $l->user_id === (int) $actor->id;
            $isDirectReport = isset($managedLookup[(int) $l->user_id]);

            $minDate = $slice->min_leave_date ? Carbon::parse($slice->min_leave_date) : $l->leave_date;
            $maxDate = $slice->max_leave_date ? Carbon::parse($slice->max_leave_date) : $l->leave_date;
            $dateYmd = $minDate?->format('Y-m-d') ?? '';

            $canManagerAct = $l->status === 'pending' && !$canGlobalApprove && $isDirectReport && !$isSelf && !$isSuper;
            $canApproveRow = ($l->status === 'pending' || ($isMultiple && $pendingInGroup > 0))
                && ($canGlobalApprove || ($canManagerAct && $reportingPermission === 'approved' && empty($l->manager_status_permission)));
            $canPreApproveRow = $canManagerAct && $reportingPermission === 'pre-approve' && empty($l->manager_status_permission);
            $canRejectRow = ($l->status === 'pending' || ($isMultiple && $pendingInGroup > 0))
                && ($canGlobalApprove || ($canManagerAct && $reportingPermission !== 'cannot-approve' && empty($l->manager_status_permission)));

            $canEditRow = $l->status === 'pending' && !$isMultiple && $this->matchesRecordScope($editScope, $actor?->id, $l->user_id, $l->added_by);
            $hasDeletePerm = $isSuper || $this->matchesRecordScope($deleteScope, $actor?->id, $l->user_id, $l->added_by);
            $canDeleteRow = $hasDeletePerm && ($l->status === 'pending' || $canDeleteApproved);

            $mappedRows[] = [
                'id' => $l->id,
                'user_id' => $l->user_id,
                'employee_profile_id' => $l->user?->employee?->id,
                'employee' => $l->user?->name ?? 'Unknown',
                'employee_image' => $l->user?->image_url,
                'employee_initials' => $l->user?->initials ?? 'U',
                'employee_code' => $l->user?->employee?->employee_code ?? ('EMP-' . $l->user_id),
                'department' => $l->user?->employee?->department?->name ?? '—',
                'designation' => $l->user?->employee?->designation?->name ?? '—',
                'is_self' => $isSelf,
                'is_direct_report' => $isDirectReport,
                'leave_type_id' => $l->leave_type_id,
                'leave_type' => $l->leaveType?->name ?? '—',
                'leave_badge_code' => $l->leaveType?->badge_code,
                'leave_color' => $l->leaveType?->color ?? '#2563eb',
                'paid' => (bool) ($l->leaveType?->paid ?? $l->paid),
                'duration' => $l->duration,
                'half_day_type' => $l->half_day_type,
                'is_multiple' => $isMultiple,
                'multiple_count' => $multiCount,
                'pending_in_group' => $pendingInGroup,
                'leave_date' => $dateYmd,
                'leave_date_label' => $minDate?->format('d M Y') ?? '—',
                'end_date_label' => ($isMultiple && $maxDate) ? $maxDate->format('d M Y') : null,
                'weekday' => $minDate?->format('l') ?? '',
                'date_tag' => $dateYmd === $todayStr ? 'Today' : ($dateYmd === $tomorrowStr ? 'Tomorrow' : null),
                'reason' => $l->reason ?? '',
                'status' => $l->status,
                'manager_status_permission' => $l->manager_status_permission,
                'approve_reason' => $l->approve_reason,
                'reject_reason' => $l->reject_reason,
                'approver' => ($l->status !== 'pending' && $l->approver) ? $l->approver->name : '—',
                'approver_profile_id' => $l->approver?->employee?->id,
                'approver_image' => $l->approver?->image_url,
                'approver_initials' => $l->approver?->initials ?? 'A',
                'approver_designation' => $l->approver?->employee?->designation?->name,
                'approved_at_label' => $l->approved_at?->format('d M Y, h:i A'),
                'group_token' => $l->group_token,
                'attachments' => $l->attachments->map(fn (LeaveAttachment $att) => $this->formatAttachment($att))->values()->all(),
                'can_approve' => $canApproveRow,
                'can_pre_approve' => $canPreApproveRow,
                'can_reject' => $canRejectRow,
                'can_edit' => $canEditRow,
                'can_delete' => $canDeleteRow,
            ];
        }

        $paginator = new LengthAwarePaginator(
            $mappedRows,
            $totalFiltered,
            $perPage,
            $currentPage,
            [
                'path' => Paginator::resolveCurrentPath(),
                'pageName' => 'page',
            ]
        );
        $paginator->appends($request->query());

        // Employee filter & drawer options
        $empListQuery = User::where('is_employee', true)->where('status', 'active');
        if ($viewScope !== 'all' && $addScope !== 'all' && $actor) {
            $allowedEmpIds = array_values(array_unique([$actor->id, ...$managedUserIds]));
            $empListQuery->whereIn('id', $allowedEmpIds);
        }

        $personalQuotas = $actor
            ? array_map(function (array $row) {
                unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
                return $row;
            }, $this->balances->forUser($actor->id))
            : [];

        $holidayDates = Holiday::orderBy('date')
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->values()
            ->all();

        return Inertia::render('HR/Leaves/Index', [
            'view' => $view,
            'month' => $month,
            'year' => $year,
            'calendarLeaves' => $calendarLeaves,
            'leaves' => $paginator,
            'stats' => $stats,
            'personalQuotas' => $personalQuotas,
            'holidayDates' => $holidayDates,
            'reportingTeamCount' => $reportingTeamCount,
            'reportingPermission' => $reportingPermission,
            'can' => [
                'view_scope' => $viewScope,
                'add' => $addScope !== 'none',
                'can_assign_others' => $addScope === 'all' || $isSuper,
                'edit_scope' => $editScope,
                'delete_scope' => $deleteScope,
                'approve' => $canGlobalApprove,
                'delete_approved' => $canDeleteApproved,
                'manage_leave_settings' => $isSuper || PermissionScope::permission($actor, 'manage_leave_setting') === 'all',
            ],
            'filters' => [
                'search' => $search,
                'status' => $status,
                'leave_type_id' => $leaveTypeId,
                'employee_id' => $employeeId,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'reporting_team' => $reportingTeam,
                'sort' => $sortBy,
                'dir' => $sortDir,
                'per_page' => $perPage,
            ],
            'employees' => $empListQuery
                ->with(['employee:id,user_id,employee_code,designation_id', 'employee.designation:id,name'])
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'image'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'code' => $u->employee?->employee_code ?? ('EMP-' . $u->id),
                    'designation' => $u->employee?->designation?->name ?? '',
                    'image_url' => $u->image_url,
                    'initials' => $u->initials,
                ]),
            'leaveTypes' => LeaveType::orderBy('id')->get(['id', 'name', 'badge_code', 'color', 'paid', 'monthly_limit', 'show_counter_on_create']),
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
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $addScope = PermissionScope::permission($actor, 'add_leave');
        if ($addScope === 'none' && !$isSuper) {
            abort(403, 'You do not have permission to apply for leave.');
        }

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'duration' => ['required', 'in:single,multiple,first_half,second_half'],
            'leave_date' => ['required_unless:duration,multiple', 'nullable', 'date'],
            'multi_start_date' => ['required_if:duration,multiple', 'nullable', 'date'],
            'multi_end_date' => ['required_if:duration,multiple', 'nullable', 'date'],
            'status' => ['nullable', 'in:pending,approved'],
            'reason' => ['required', 'string', 'max:2000'],
            'uploads' => ['nullable', 'array'],
            'uploads.*' => ['file', 'max:10240'],
        ]);

        if ($addScope !== 'all' && !$isSuper && $actor) {
            $validated['user_id'] = $actor->id;
        }
        if (PermissionScope::permission($actor, 'approve_or_reject_leaves') !== 'all' && !$isSuper) {
            $validated['status'] = 'pending';
        }

        $created = $this->workflow->create($validated, $actor?->id);

        // Attach uploaded files to the representative (MIN id) leave row of the batch
        $targetLeave = ($created->duration === 'multiple' && !empty($created->group_token))
            ? (Leave::where('group_token', $created->group_token)->orderBy('id')->first() ?? $created)
            : $created;

        $this->saveAttachments($request, $targetLeave, $actor?->id);

        return back()->with('success', 'Leave request created successfully.');
    }

    public function preApprove(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->assertCanManagerOrGlobalAct($actor, $leave, 'pre-approve');

        $scope = (string) $request->input('scope', 'group');
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            Leave::where('group_token', $leave->group_token)
                ->where('status', 'pending')
                ->update(['manager_status_permission' => 'pre-approve']);
        } else {
            $leave->update(['manager_status_permission' => 'pre-approve']);
        }

        return back()->with('success', 'Leave request pre-approved by reporting manager.');
    }

    public function approve(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->assertCanManagerOrGlobalAct($actor, $leave, 'approve');

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'scope' => ['nullable', 'in:single,group'],
        ]);

        $scope = $validated['scope'] ?? 'group';
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::where('group_token', $leave->group_token)->where('status', 'pending')->get();
            foreach ($batch as $item) {
                $this->workflow->approve($item, $actor?->id, $validated['reason'] ?? null);
            }
        } else {
            $this->workflow->approve($leave, $actor?->id, $validated['reason'] ?? null);
        }

        return back()->with('success', 'Leave request approved.');
    }

    public function reject(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $this->assertCanManagerOrGlobalAct($actor, $leave, 'reject');

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'scope' => ['nullable', 'in:single,group'],
        ]);

        $scope = $validated['scope'] ?? 'group';
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::where('group_token', $leave->group_token)->where('status', 'pending')->get();
            foreach ($batch as $item) {
                $this->workflow->reject($item, $actor?->id, $validated['reason'] ?? null);
            }
        } else {
            $this->workflow->reject($leave, $actor?->id, $validated['reason'] ?? null);
        }

        return back()->with('success', 'Leave request rejected.');
    }

    public function update(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = PermissionScope::permission($actor, 'edit_leave');
        $canGlobalApprove = $isSuper || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all';

        if ((!$isSuper && $editScope === 'none') || $leave->status !== 'pending') {
            abort(403, 'This leave request cannot be edited.');
        }
        if (!$isSuper && !$this->matchesRecordScope($editScope, $actor?->id, $leave->user_id, $leave->added_by)) {
            abort(403);
        }

        $validated = $request->validate([
            'leave_type_id' => ['required', 'exists:leave_types,id'],
            'leave_date' => ['required', 'date'],
            'duration' => ['nullable', 'in:single,first_half,second_half'],
            'status' => ['required', 'in:pending,approved,rejected'],
            'reason' => ['required', 'string', 'max:2000'],
            'reject_reason' => ['nullable', 'string', 'max:1000'],
            'uploads' => ['nullable', 'array'],
            'uploads.*' => ['file', 'max:10240'],
        ]);

        $nextStatus = $canGlobalApprove ? $validated['status'] : $leave->status;
        $durationInput = $validated['duration'] ?? ($leave->duration === 'half day' ? ($leave->half_day_type ?: 'first_half') : 'single');
        $isHalf = in_array($durationInput, ['first_half', 'second_half'], true);
        $dbDuration = $leave->duration === 'multiple' ? 'multiple' : ($isHalf ? 'half day' : 'single');
        $increment = $dbDuration === 'half day' ? 0.5 : 1.0;

        if ($nextStatus !== 'rejected') {
            $bal = $this->balances->balanceForType((int) $leave->user_id, (int) $validated['leave_type_id'], $validated['leave_date'], $leave->id);
            if (($bal['used'] + $increment) > $bal['allocated']) {
                throw ValidationException::withMessages([
                    'leave_type_id' => 'Insufficient leave balance. Remaining: ' . $bal['remaining'] . ' day(s).',
                ]);
            }
        }

        $leaveType = LeaveType::findOrFail((int) $validated['leave_type_id']);

        $leave->update([
            'leave_type_id' => $leaveType->id,
            'paid' => (bool) $leaveType->paid,
            'leave_date' => $validated['leave_date'],
            'duration' => $dbDuration,
            'half_day_type' => $isHalf ? $durationInput : null,
            'status' => $nextStatus,
            'reason' => $validated['reason'],
            'reject_reason' => $nextStatus === 'rejected' ? ($validated['reject_reason'] ?? null) : null,
            'approved_by' => in_array($nextStatus, ['approved', 'rejected'], true) ? ($leave->approved_by ?: $actor?->id) : null,
            'approved_at' => in_array($nextStatus, ['approved', 'rejected'], true) ? ($leave->approved_at ?: now()) : null,
        ]);

        $this->saveAttachments($request, $leave, $actor?->id);

        return back()->with('success', 'Leave request updated.');
    }

    public function export(Request $request): StreamedResponse
    {
        $actor = $request->user();
        $viewScope = PermissionScope::permission($actor, 'view_leave');
        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');
        $managedUserIds = $actor
            ? Employee::where('reporting_manager_id', $actor->id)->pluck('user_id')->map(fn ($id) => (int) $id)->all()
            : [];

        $filtersBag = [
            'view' => (string) $request->query('view', 'list'),
            'search' => trim((string) $request->query('search', '')),
            'status' => (string) $request->query('status', 'all'),
            'leave_type_id' => (string) $request->query('leave_type_id', 'all'),
            'employee_id' => (string) $request->query('employee_id', 'all'),
            'start_date' => trim((string) $request->query('start_date', '')),
            'end_date' => trim((string) $request->query('end_date', '')),
            'reporting_team' => in_array((string) $request->query('reporting_team', '0'), ['1', 'true', 'yes'], true),
        ];

        $ids = $this->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
            ->orderByDesc('leaves.leave_date')
            ->pluck('leaves.id')
            ->all();

        $leaves = Leave::with(['user:id,name', 'user.employee.department:id,name', 'leaveType:id,name,paid', 'approver:id,name'])
            ->whereIn('id', $ids)
            ->orderByDesc('leave_date')
            ->get();

        return response()->streamDownload(function () use ($leaves) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Employee', 'Department', 'Leave Type', 'Paid', 'Date', 'Duration', 'Half Day Slot', 'Status', 'Pre-Approved', 'Approver', 'Reason']);
            foreach ($leaves as $l) {
                fputcsv($out, [
                    $l->id,
                    $l->user?->name,
                    $l->user?->employee?->department?->name,
                    $l->leaveType?->name,
                    ($l->leaveType?->paid ?? $l->paid) ? 'Yes' : 'No',
                    $l->leave_date?->format('Y-m-d'),
                    $l->duration,
                    $l->half_day_type ?? '',
                    $l->status,
                    $l->manager_status_permission === 'pre-approve' ? 'Yes' : 'No',
                    $l->approver?->name,
                    $l->reason,
                ]);
            }
            fclose($out);
        }, 'leaves-export-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    public function destroy(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $delScope = PermissionScope::permission($actor, 'delete_leave');

        if (!$isSuper && !$this->matchesRecordScope($delScope, $actor?->id, $leave->user_id, $leave->added_by)) {
            abort(403);
        }

        $scope = (string) $request->input('scope', 'single');
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::with('attachments')->where('group_token', $leave->group_token)->get();
            $hasFinalized = $batch->contains(fn (Leave $item) => $item->status !== 'pending');
            if ($hasFinalized && !$canDeleteApproved) {
                abort(403, 'You do not have permission to delete finalized leaves.');
            }
            foreach ($batch as $item) {
                $this->purgeAttachments($item);
                $item->delete();
            }
            return back()->with('success', 'Multi-day leave request deleted.');
        }

        if ($leave->status !== 'pending' && !$canDeleteApproved) {
            abort(403, 'You do not have permission to delete finalized leaves.');
        }

        $leave->loadMissing('attachments');
        $this->purgeAttachments($leave);
        $leave->delete();

        return back()->with('success', 'Leave record deleted.');
    }

    public function related(Request $request, string $groupToken): JsonResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canGlobalApprove = $isSuper || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all';
        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $deleteScope = PermissionScope::permission($actor, 'delete_leave');
        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');
        $managedUserIds = $actor
            ? Employee::where('reporting_manager_id', $actor->id)->pluck('user_id')->map(fn ($id) => (int) $id)->all()
            : [];

        $rows = Leave::query()
            ->with(['user:id,name,email,image', 'leaveType:id,name,color,paid', 'approver:id,name', 'attachments'])
            ->where('group_token', $groupToken)
            ->orderBy('leave_date')
            ->get();

        $first = $rows->first();
        if ($first) {
            $viewScope = PermissionScope::permission($actor, 'view_leave');
            $isManager = in_array((int) $first->user_id, $managedUserIds, true) && $reportingPermission !== 'cannot-approve';
            if (!$isSuper && !$isManager && !$this->matchesRecordScope($viewScope, $actor?->id, $first->user_id, $first->added_by)) {
                abort(403);
            }
        }

        $items = $rows->map(function (Leave $l) use ($actor, $isSuper, $canGlobalApprove, $canDeleteApproved, $deleteScope, $reportingPermission, $managedUserIds) {
            $isSelf = $actor && (int) $l->user_id === (int) $actor->id;
            $isDirectReport = in_array((int) $l->user_id, $managedUserIds, true);
            $canManagerAct = $l->status === 'pending' && !$canGlobalApprove && $isDirectReport && !$isSelf && !$isSuper;

            return [
                'id' => $l->id,
                'employee' => $l->user?->name ?? 'Unknown',
                'employee_image' => $l->user?->image_url,
                'employee_initials' => $l->user?->initials ?? 'U',
                'leave_type' => $l->leaveType?->name ?? '—',
                'leave_color' => $l->leaveType?->color ?? '#2563eb',
                'paid' => (bool) ($l->leaveType?->paid ?? $l->paid),
                'leave_date' => $l->leave_date?->format('Y-m-d') ?? '',
                'leave_date_label' => $l->leave_date?->format('d M Y') ?? '—',
                'weekday' => $l->leave_date?->format('l') ?? '',
                'duration' => $l->duration,
                'status' => $l->status,
                'manager_status_permission' => $l->manager_status_permission,
                'reason' => $l->reason ?? '',
                'approve_reason' => $l->approve_reason,
                'reject_reason' => $l->reject_reason,
                'approver' => $l->approver?->name ?? '—',
                'attachments' => $l->attachments->map(fn (LeaveAttachment $att) => $this->formatAttachment($att))->values()->all(),
                'can_approve' => $l->status === 'pending' && ($canGlobalApprove || ($canManagerAct && $reportingPermission === 'approved' && empty($l->manager_status_permission))),
                'can_pre_approve' => $canManagerAct && $reportingPermission === 'pre-approve' && empty($l->manager_status_permission),
                'can_reject' => $l->status === 'pending' && ($canGlobalApprove || ($canManagerAct && $reportingPermission !== 'cannot-approve' && empty($l->manager_status_permission))),
                'can_delete' => ($isSuper || $this->matchesRecordScope($deleteScope, $actor?->id, $l->user_id, $l->added_by))
                    && ($l->status === 'pending' || $canDeleteApproved),
            ];
        });

        return response()->json([
            'group_token' => $groupToken,
            'pending_count' => $rows->where('status', 'pending')->count(),
            'items' => $items,
        ]);
    }

    public function bulkAction(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:leaves,id'],
            'action' => ['required', 'in:approve,reject,pending,delete'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);

        if (in_array($validated['action'], ['approve', 'reject', 'pending'], true)
            && !$isSuper
            && PermissionScope::permission($actor, 'approve_or_reject_leaves') !== 'all'
        ) {
            abort(403, 'You do not have permission to bulk update leave statuses.');
        }

        if ($validated['action'] === 'delete'
            && !$isSuper
            && PermissionScope::permission($actor, 'delete_leave') !== 'all'
        ) {
            abort(403, 'You do not have permission to bulk delete leaves.');
        }

        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $selected = Leave::whereIn('id', $validated['ids'])->get();

        // Expand any selected grouped multi-day rows to include all rows sharing their group_token (exact Pms-badarexpo parity)
        $tokens = $selected->where('duration', 'multiple')->pluck('group_token')->filter()->unique()->values()->all();
        $targets = !empty($tokens)
            ? Leave::with('attachments')->where(function ($q) use ($validated, $tokens) {
                $q->whereIn('id', $validated['ids'])->orWhereIn('group_token', $tokens);
            })->get()
            : Leave::with('attachments')->whereIn('id', $validated['ids'])->get();

        $count = 0;
        foreach ($targets as $leave) {
            if ($validated['action'] === 'approve') {
                $this->workflow->approve($leave, $actor?->id, $validated['reason'] ?? null);
                $count++;
            } elseif ($validated['action'] === 'reject') {
                $this->workflow->reject($leave, $actor?->id, $validated['reason'] ?? 'Bulk rejected');
                $count++;
            } elseif ($validated['action'] === 'pending') {
                $leave->update(['status' => 'pending', 'approved_by' => null, 'approved_at' => null]);
                $count++;
            } elseif ($validated['action'] === 'delete') {
                if ($leave->status !== 'pending' && !$canDeleteApproved) {
                    continue;
                }
                $this->purgeAttachments($leave);
                $leave->delete();
                $count++;
            }
        }

        return back()->with('success', "Bulk action applied to {$count} leave record(s).");
    }

    public function downloadAttachment(Request $request, LeaveAttachment $attachment): StreamedResponse
    {
        if (!$attachment->hashname || !Storage::disk('public')->exists($attachment->hashname)) {
            abort(404, 'Attachment file not found.');
        }

        return Storage::disk('public')->download($attachment->hashname, $attachment->filename);
    }

    public function destroyAttachment(Request $request, Leave $leave, LeaveAttachment $attachment): RedirectResponse
    {
        if ((int) $attachment->leave_id !== (int) $leave->id) {
            abort(404);
        }

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = PermissionScope::permission($actor, 'edit_leave');
        if (!$isSuper && !$this->matchesRecordScope($editScope, $actor?->id, $leave->user_id, $leave->added_by)) {
            abort(403);
        }

        if ($attachment->hashname && Storage::disk('public')->exists($attachment->hashname)) {
            Storage::disk('public')->delete($attachment->hashname);
        }
        $attachment->delete();

        return back()->with('success', 'Attachment removed.');
    }

    /**
     * @param  array<int, int>  $managedUserIds
     * @param  array<string, mixed>  $filters
     */
    private function buildBaseQuery(
        ?User $actor,
        string $viewScope,
        string $reportingPermission,
        array $managedUserIds,
        array $filters,
        bool $includeStatus,
    ): QueryBuilder {
        $isSuper = PermissionScope::isSuperAdmin($actor);

        $query = DB::table('leaves')
            ->join('leave_types', 'leave_types.id', '=', 'leaves.leave_type_id')
            ->join('users', 'users.id', '=', 'leaves.user_id')
            ->leftJoin('employees', 'employees.user_id', '=', 'users.id')
            ->leftJoin('designations', 'designations.id', '=', 'employees.designation_id')
            ->leftJoin('users as approver', 'approver.id', '=', 'leaves.approved_by');

        if (($filters['view'] ?? 'list') === 'personal' && $actor) {
            $query->where('leaves.user_id', $actor->id);
        } elseif (!$isSuper) {
            if ($viewScope === 'none') {
                $query->whereRaw('1 = 0');
            } elseif ($viewScope === 'owned' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.user_id', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            } elseif ($viewScope === 'added' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.added_by', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            } elseif ($viewScope === 'both' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.user_id', $actor->id)->orWhere('leaves.added_by', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            }
        }

        if (!empty($filters['reporting_team']) && $actor) {
            $query->where('employees.reporting_manager_id', $actor->id);
        }

        if (($filters['employee_id'] ?? 'all') !== 'all' && is_numeric($filters['employee_id'])) {
            $query->where('leaves.user_id', (int) $filters['employee_id']);
        }

        if (($filters['leave_type_id'] ?? 'all') !== 'all' && is_numeric($filters['leave_type_id'])) {
            $query->where('leaves.leave_type_id', (int) $filters['leave_type_id']);
        }

        if ($includeStatus && in_array($filters['status'] ?? 'all', ['pending', 'approved', 'rejected'], true)) {
            $query->where('leaves.status', $filters['status']);
        }

        if (!empty($filters['start_date'])) {
            $query->whereDate('leaves.leave_date', '>=', $filters['start_date']);
        }

        if (!empty($filters['end_date'])) {
            $query->whereDate('leaves.leave_date', '<=', $filters['end_date']);
        }

        if (!empty($filters['search'])) {
            $like = '%' . $filters['search'] . '%';
            $query->where(function ($q) use ($like) {
                $q->where('users.name', 'like', $like)
                    ->orWhere('employees.employee_code', 'like', $like)
                    ->orWhere('approver.name', 'like', $like)
                    ->orWhere('leaves.reason', 'like', $like)
                    ->orWhere('leave_types.name', 'like', $like);
            });
        }

        return $query;
    }

    private function matchesRecordScope(string $scope, ?int $actorId, ?int $ownerId, ?int $addedBy): bool
    {
        if ($scope === 'all') {
            return true;
        }
        if (!$actorId || $scope === 'none') {
            return false;
        }
        if ($scope === 'owned') {
            return (int) $ownerId === (int) $actorId;
        }
        if ($scope === 'added') {
            return (int) $addedBy === (int) $actorId;
        }
        if ($scope === 'both') {
            return (int) $ownerId === (int) $actorId || (int) $addedBy === (int) $actorId;
        }

        return false;
    }

    private function assertCanManagerOrGlobalAct(?User $actor, Leave $leave, string $action): void
    {
        if (!$actor) {
            abort(403);
        }

        if (PermissionScope::isSuperAdmin($actor) || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all') {
            return;
        }

        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');
        $isDirectReport = Employee::where('user_id', $leave->user_id)
            ->where('reporting_manager_id', $actor->id)
            ->exists();

        if (!$isDirectReport || (int) $leave->user_id === (int) $actor->id || $reportingPermission === 'cannot-approve') {
            abort(403, 'You do not have permission to perform this leave approval action.');
        }

        if ($action === 'approve' && $reportingPermission !== 'approved') {
            abort(403, 'Reporting managers can only pre-approve leaves under current settings.');
        }
    }

    private function saveAttachments(Request $request, Leave $leave, ?int $actorId): void
    {
        if (!$request->hasFile('uploads')) {
            return;
        }

        foreach ((array) $request->file('uploads') as $file) {
            if (!$file) {
                continue;
            }
            $storedPath = $file->store('leave-attachments/' . $leave->id, 'public');
            LeaveAttachment::create([
                'leave_id' => $leave->id,
                'user_id' => $actorId ?? $leave->user_id,
                'filename' => $file->getClientOriginalName(),
                'hashname' => $storedPath,
                'size' => (int) $file->getSize(),
            ]);
        }
    }

    private function purgeAttachments(Leave $leave): void
    {
        foreach ($leave->attachments as $att) {
            if ($att->hashname && Storage::disk('public')->exists($att->hashname)) {
                Storage::disk('public')->delete($att->hashname);
            }
            $att->delete();
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function formatAttachment(LeaveAttachment $att): array
    {
        $bytes = (int) $att->size;
        $sizeLabel = '—';
        if ($bytes > 0) {
            $units = ['B', 'KB', 'MB', 'GB'];
            $pow = min((int) floor(log($bytes, 1024)), count($units) - 1);
            $sizeLabel = round($bytes / (1024 ** $pow), 1) . ' ' . $units[$pow];
        }

        return [
            'id' => $att->id,
            'filename' => $att->filename,
            'size' => $sizeLabel,
            'url' => $att->hashname ? asset('storage/' . $att->hashname) : null,
            'download_url' => "/leaves/attachments/{$att->id}/download",
        ];
    }
}
