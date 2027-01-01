<?php

namespace App\Modules\HR\Leaves\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Http\Requests\StoreLeaveRequest;
use App\Modules\HR\Leaves\Http\Requests\UpdateLeaveRequest;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveAttachment;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use App\Modules\HR\Leaves\Services\LeaveQueryService;
use App\Modules\HR\Leaves\Services\LeaveWorkflowService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class LeaveController extends Controller
{
    public function __construct(
        private readonly LeaveBalanceService $balances,
        private readonly LeaveWorkflowService $workflow,
        private readonly LeaveQueryService $queryService,
        private readonly SystemNotificationService $notifications,
    ) {}

    public function index(Request $request): Response
    {
        $view = (string) $request->query('view', 'list');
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

        $managedUserIds = PermissionScope::managedUserIds($actor);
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

        $statsRows = $this->queryService
            ->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, false)
            ->select(['leaves.id', 'leaves.group_token', 'leaves.duration', 'leaves.status'])
            ->get();

        $seenGroups = ['total' => [], 'pending' => [], 'approved' => [], 'rejected' => []];
        foreach ($statsRows as $sr) {
            $key = ($sr->duration === 'multiple' && !empty($sr->group_token)) ? 'g_' . $sr->group_token : 's_' . $sr->id;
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

        $calendarLeaves = [];
        if ($view === 'calendar') {
            $startOfMonth = Carbon::createFromDate($year, $month, 1)->startOfDay();
            $endOfMonth = $startOfMonth->copy()->endOfMonth()->endOfDay();
            $calIds = $this->queryService
                ->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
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

        $groupExpr = "CASE WHEN leaves.duration = 'multiple' AND leaves.group_token IS NOT NULL AND leaves.group_token != '' THEN leaves.group_token ELSE NULL END";
        $singleExpr = "CASE WHEN leaves.duration = 'multiple' AND leaves.group_token IS NOT NULL AND leaves.group_token != '' THEN 0 ELSE leaves.id END";

        $groupedQuery = $this->queryService
            ->buildBaseQuery($actor, $viewScope, $reportingPermission, $managedUserIds, $filtersBag, true)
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

            $canEditRow = $l->status === 'pending' && !$isMultiple && ($isSuper || PermissionScope::matchesRecord($editScope, $actor?->id, $l->user_id, $l->added_by));
            $hasDeletePerm = $isSuper || PermissionScope::matchesRecord($deleteScope, $actor?->id, $l->user_id, $l->added_by);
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
                'attachments' => $l->attachments->map(fn (LeaveAttachment $att) => $this->queryService->formatAttachment($att))->values()->all(),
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
            ['path' => Paginator::resolveCurrentPath(), 'pageName' => 'page']
        );
        $paginator->appends($request->query());

        $empListQuery = User::where('is_employee', true)->where('status', 'active');
        if ($viewScope !== 'all' && $addScope !== 'all' && !$isSuper && $actor) {
            $empListQuery->whereIn('id', array_values(array_unique([$actor->id, ...$managedUserIds])));
        }

        $personalQuotas = $actor
            ? array_map(function (array $row) {
                unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
                return $row;
            }, $this->balances->forUser($actor->id))
            : [];

        return Inertia::render('HR/Leaves/Index', [
            'view' => $view,
            'month' => $month,
            'year' => $year,
            'calendarLeaves' => $calendarLeaves,
            'leaves' => $paginator,
            'stats' => $stats,
            'personalQuotas' => $personalQuotas,
            'holidayDates' => fn () => Holiday::orderBy('date')->pluck('date')->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))->values()->all(),
            'reportingTeamCount' => $reportingTeamCount,
            'reportingPermission' => $reportingPermission,
            'can' => [
                'view_scope' => $viewScope,
                'add' => $isSuper || $addScope !== 'none',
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
            'employees' => fn () => $empListQuery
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
            'leaveTypes' => fn () => LeaveType::orderBy('id')->get(['id', 'name', 'badge_code', 'color', 'paid', 'monthly_limit', 'show_counter_on_create']),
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

    public function store(StoreLeaveRequest $request): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $addScope = PermissionScope::permission($actor, 'add_leave');
        $validated = $request->validated();

        if ($addScope !== 'all' && !$isSuper && $actor) {
            $validated['user_id'] = $actor->id;
        }
        if (PermissionScope::permission($actor, 'approve_or_reject_leaves') !== 'all' && !$isSuper) {
            $validated['status'] = 'pending';
        }

        $created = $this->workflow->create($validated, $actor?->id);
        $targetLeave = ($created->duration === 'multiple' && !empty($created->group_token))
            ? (Leave::where('group_token', $created->group_token)->orderBy('id')->first() ?? $created)
            : $created;

        $this->queryService->saveAttachments($request, $targetLeave, $actor?->id);

        $applicant = User::find($targetLeave->user_id);
        $managerId = Employee::where('user_id', $targetLeave->user_id)->value('reporting_manager_id');
        if ($managerId && ($manager = User::find($managerId))) {
            $this->notifications->notifyUsers(
                [$manager],
                'new-leave-application',
                'New Leave Application',
                ($applicant?->name ?? 'An employee') . " applied for leave on {$targetLeave->leave_date?->format('d M Y')}.",
                '/leaves'
            );
        }

        return back()->with('success', 'Leave request created successfully.');
    }

    public function update(UpdateLeaveRequest $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canGlobalApprove = $isSuper || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all';
        $validated = $request->validated();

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

        $this->queryService->saveAttachments($request, $leave, $actor?->id);

        return back()->with('success', 'Leave request updated.');
    }

    public function destroy(Request $request, Leave $leave): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canDeleteApproved = $isSuper || PermissionScope::permission($actor, 'delete_approve_leaves') === 'all';
        $delScope = PermissionScope::permission($actor, 'delete_leave');

        if (!$isSuper && !PermissionScope::matchesRecord($delScope, $actor?->id, $leave->user_id, $leave->added_by)) {
            abort(403);
        }

        $scope = (string) $request->input('scope', 'single');
        if ($scope === 'group' && $leave->duration === 'multiple' && !empty($leave->group_token)) {
            $batch = Leave::with('attachments')->where('group_token', $leave->group_token)->get();
            if ($batch->contains(fn (Leave $item) => $item->status !== 'pending') && !$canDeleteApproved) {
                abort(403, 'You do not have permission to delete finalized leaves.');
            }
            foreach ($batch as $item) {
                $this->queryService->purgeAttachments($item);
                $item->delete();
            }
            return back()->with('success', 'Multi-day leave request deleted.');
        }

        if ($leave->status !== 'pending' && !$canDeleteApproved) {
            abort(403, 'You do not have permission to delete finalized leaves.');
        }

        $leave->loadMissing('attachments');
        $this->queryService->purgeAttachments($leave);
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
        $managedUserIds = PermissionScope::managedUserIds($actor);

        $rows = Leave::query()
            ->with(['user:id,name,email,image', 'leaveType:id,name,color,paid', 'approver:id,name', 'attachments'])
            ->where('group_token', $groupToken)
            ->orderBy('leave_date')
            ->get();

        $first = $rows->first();
        if ($first) {
            $viewScope = PermissionScope::permission($actor, 'view_leave');
            $isManager = in_array((int) $first->user_id, $managedUserIds, true) && $reportingPermission !== 'cannot-approve';
            if (!$isSuper && !$isManager && !PermissionScope::matchesRecord($viewScope, $actor?->id, $first->user_id, $first->added_by)) {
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
                'attachments' => $l->attachments->map(fn (LeaveAttachment $att) => $this->queryService->formatAttachment($att))->values()->all(),
                'can_approve' => $l->status === 'pending' && ($canGlobalApprove || ($canManagerAct && $reportingPermission === 'approved' && empty($l->manager_status_permission))),
                'can_pre_approve' => $canManagerAct && $reportingPermission === 'pre-approve' && empty($l->manager_status_permission),
                'can_reject' => $l->status === 'pending' && ($canGlobalApprove || ($canManagerAct && $reportingPermission !== 'cannot-approve' && empty($l->manager_status_permission))),
                'can_delete' => ($isSuper || PermissionScope::matchesRecord($deleteScope, $actor?->id, $l->user_id, $l->added_by))
                    && ($l->status === 'pending' || $canDeleteApproved),
            ];
        });

        return response()->json([
            'group_token' => $groupToken,
            'pending_count' => $rows->where('status', 'pending')->count(),
            'items' => $items,
        ]);
    }
}
