<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Employees\Http\Requests\StoreEmployeeRequest;
use App\Modules\HR\Employees\Http\Requests\UpdateEmployeeRequest;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Models\EmployeeDocument;
use App\Modules\HR\Employees\Models\EmployeeEmergencyContact;
use App\Modules\HR\Employees\Services\EmployeeDirectoryService;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class EmployeeController extends Controller
{
    public function __construct(private readonly EmployeeDirectoryService $directory) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $departmentId = (string) $request->query('department_id', 'all');
        $status = (string) $request->query('status', 'active');
        if (!in_array($status, ['all', 'active', 'inactive'], true)) {
            $status = 'active';
        }
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $viewScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_employees');

        $query = Employee::query()->with([
            'user:id,name,email,status,mobile,gender,salutation,image,locale,country_id,country_phonecode,login_allowed,email_notifications,customised_permissions',
            'user.roles:id,name,display_name',
            'department:id,name',
            'designation:id,name',
            'reportingManager:id,name,email,image',
        ]);

        if ($viewScope === 'none') {
            $query->whereRaw('1 = 0');
        } elseif ($viewScope === 'owned' && $actor) {
            $query->where('user_id', $actor->id);
        } elseif ($viewScope === 'added' && $actor) {
            $query->where('added_by', $actor->id);
        } elseif ($viewScope === 'both' && $actor) {
            $query->where(fn ($q) => $q->where('user_id', $actor->id)->orWhere('added_by', $actor->id));
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('employee_code', 'like', "%{$search}%")
                    ->orWhere('cnic_passport', 'like', "%{$search}%")
                    ->orWhere('extension_no', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"))
                    ->orWhereHas('designation', fn ($d) => $d->where('name', 'like', "%{$search}%"));
            });
        }

        if ($departmentId !== 'all' && is_numeric($departmentId)) {
            $query->where('department_id', (int) $departmentId);
        }

        if ($status !== 'all') {
            $query->whereHas('user', fn ($u) => $u->where('status', $status));
        }

        $countries = DB::table('countries')->orderBy('nicename')->get(['id', 'iso', 'nicename', 'phonecode']);
        $countryNames = $countries->pluck('nicename', 'id')->all();

        $employees = $query->orderByDesc('id')->paginate($perPage)->withQueryString()->through(function (Employee $e) use ($countryNames) {
            $user = $e->user;
            $effectiveRole = $user ? PermissionScope::effectiveRole($user) : null;
            return [
                'id' => $e->id,
                'user_id' => $e->user_id,
                'employee_code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                'name' => $user?->name ?? 'Unknown',
                'email' => $user?->email ?? '',
                'mobile' => $user?->mobile ?? '',
                'country_id' => $user?->country_id,
                'country' => $user?->country_id ? ($countryNames[$user->country_id] ?? '—') : '—',
                'country_phonecode' => $user?->country_phonecode,
                'gender' => $user?->gender ?? 'male',
                'locale' => $user?->locale ?? 'en',
                'image' => $user?->image,
                'image_url' => $user?->image_url,
                'role' => $effectiveRole?->name ?? 'employee',
                'role_label' => $effectiveRole?->display_name ?? ucwords(str_replace(['_', '-'], ' ', $effectiveRole?->name ?? 'Employee')),
                'customised_permissions' => (bool) ($user?->customised_permissions ?? false),
                'status' => $user?->status ?? 'active',
                'login_allowed' => (bool) ($user?->login_allowed ?? true),
                'email_notifications' => (bool) ($user?->email_notifications ?? true),
                'department_id' => $e->department_id,
                'department' => $e->department?->name ?? '—',
                'designation_id' => $e->designation_id,
                'designation' => $e->designation?->name ?? '—',
                'reporting_manager_id' => $e->reporting_manager_id,
                'reporting_manager' => $e->reportingManager?->name ?? '—',
                'reporting_manager_image_url' => $e->reportingManager?->image_url,
                'joining_date' => $e->joining_date?->format('Y-m-d') ?? '',
                'last_date' => $e->last_date?->format('Y-m-d') ?? '',
                'probation_end_date' => $e->probation_end_date?->format('Y-m-d') ?? '',
                'notice_period_start_date' => $e->notice_period_start_date?->format('Y-m-d') ?? '',
                'notice_period_end_date' => $e->notice_period_end_date?->format('Y-m-d') ?? '',
                'date_of_birth' => $e->date_of_birth?->format('Y-m-d') ?? '',
                'address' => $e->address ?? '',
                'about_me' => $e->about_me ?? '',
                'hourly_rate' => $e->hourly_rate !== null ? (string) $e->hourly_rate : '',
                'slack_username' => $e->slack_username ?? '',
                'skills' => is_array($e->skills) ? implode(', ', $e->skills) : '',
                'employment_type' => $e->employment_type ?? '',
                'marital_status' => $e->marital_status ?? 'unmarried',
                'extension_no' => $e->extension_no ?? '',
                'cnic_passport' => $e->cnic_passport ?? '',
                'father_husband_name' => $e->father_husband_name ?? '',
            ];
        });

        return Inertia::render('HR/Employees/Index', [
            'employees' => $employees,
            'stats' => [
                'total' => Employee::count(),
                'active' => Employee::whereHas('user', fn ($u) => $u->where('status', 'active'))->count(),
                'inactive' => Employee::whereHas('user', fn ($u) => $u->where('status', 'inactive'))->count(),
                'departments' => Department::count(),
            ],
            'filters' => [
                'search' => $search,
                'department_id' => $departmentId,
                'status' => $status,
                'per_page' => $perPage,
            ],
            'nextEmployeeCode' => fn () => (string) ((int) Employee::count() + 1),
            'departments' => fn () => Department::orderBy('name')->get(['id', 'name']),
            'designations' => fn () => Designation::orderBy('name')->get(['id', 'name']),
            'managers' => fn () => User::where('is_employee', true)
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'image'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'image_url' => $u->image_url,
                    'initials' => $u->initials,
                ]),
            'countries' => fn () => $countries,
            'roles' => fn () => Role::where('name', '!=', 'client')->orderBy('id')->get(['id', 'name', 'display_name']),
            'can' => [
                'view_scope' => $viewScope,
                'add' => $isSuper || PermissionScope::permission($actor, 'add_employees') !== 'none',
                'edit_scope' => $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_employees'),
                'delete_scope' => $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_employees'),
                'change_role' => $isSuper || PermissionScope::permission($actor, 'change_employee_role') === 'all',
                'manage_permissions' => $isSuper || PermissionScope::permission($actor, 'manage_role_permission_setting') === 'all',
                'update_leaves_quota' => $isSuper
                    || PermissionScope::permission($actor, 'update_leaves_quota') === 'all'
                    || PermissionScope::permission($actor, 'manage_leave_setting') === 'all',
            ],
        ]);
    }

    public function show(Request $request, Employee $employee, LeaveBalanceService $balances): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $viewScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_employees');
        if (!PermissionScope::matchesRecord($viewScope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403);
        }

        $employee->load([
            'user.roles:id,name,display_name',
            'department:id,name',
            'designation:id,name',
            'reportingManager:id,name,email,image',
        ]);

        $user = $employee->user;
        $effectiveRole = $user ? PermissionScope::effectiveRole($user) : null;
        $countryName = $user?->country_id ? DB::table('countries')->where('id', $user->country_id)->value('nicename') : null;

        $directReports = Employee::with(['user:id,name,email,image,status', 'designation:id,name'])
            ->where('reporting_manager_id', $employee->user_id)
            ->orderBy('id')
            ->get()
            ->map(fn (Employee $dr) => [
                'id' => $dr->id,
                'name' => $dr->user?->name ?? 'Unknown',
                'designation' => $dr->designation?->name ?? '—',
                'status' => $dr->user?->status ?? 'active',
                'image_url' => $dr->user?->image_url,
                'initials' => $dr->user?->initials ?? 'U',
            ]);

        $canViewDocs = $isSuper || PermissionScope::matchesRecord(PermissionScope::permission($actor, 'view_documents'), $actor?->id, $employee->user_id, $employee->added_by);
        $documents = $canViewDocs
            ? EmployeeDocument::where('user_id', $employee->user_id)
                ->orderByDesc('id')
                ->get()
                ->map(fn (EmployeeDocument $d) => [
                    'id' => $d->id,
                    'name' => $d->name,
                    'filename' => $d->filename,
                    'url' => $d->hashname ? asset('storage/' . $d->hashname) : null,
                    'download_url' => "/employees/{$employee->id}/documents/{$d->id}/download",
                    'created_at' => $d->created_at?->format('d M Y'),
                ])
            : [];

        $canManageContacts = $isSuper
            || PermissionScope::permission($actor, 'manage_emergency_contact') === 'all'
            || (int) $employee->user_id === (int) $actor?->id;

        $contacts = $canManageContacts
            ? EmployeeEmergencyContact::where('user_id', $employee->user_id)
                ->orderByDesc('id')
                ->get(['id', 'name', 'relationship', 'mobile', 'email', 'address'])
            : [];

        $canUpdateLeaveQuota = $isSuper
            || PermissionScope::permission($actor, 'update_leaves_quota') === 'all'
            || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';

        $quotas = array_map(function (array $row) {
            unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
            return $row;
        }, $balances->forUser($employee->user_id, null, null, $canUpdateLeaveQuota));

        $leaves = Leave::with(['leaveType:id,name,color', 'approver:id,name'])
            ->where('user_id', $employee->user_id)
            ->orderByDesc('leave_date')
            ->limit(50)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'type' => $l->leaveType?->name ?? '—',
                'color' => $l->leaveType?->color ?? '#2563eb',
                'date' => $l->leave_date?->format('d M Y') ?? '—',
                'duration' => $l->duration,
                'reason' => $l->reason ?? '',
                'status' => $l->status,
                'approver' => $l->approver?->name ?? '—',
            ]);

        $attendances = Attendance::with('shift:id,name,color')
            ->where('user_id', $employee->user_id)
            ->orderByDesc('clock_in_time')
            ->limit(40)
            ->get()
            ->map(function (Attendance $a) {
                $inPkt = $a->clock_in_time?->copy()->setTimezone('Asia/Karachi');
                $outPkt = $a->clock_out_time?->copy()->setTimezone('Asia/Karachi');
                return [
                    'id' => $a->id,
                    'date' => $inPkt?->format('d M Y') ?? '—',
                    'clock_in' => $inPkt?->format('H:i') ?? '—',
                    'clock_out' => $outPkt?->format('H:i') ?? '—',
                    'shift' => $a->shift?->name ?? '—',
                    'source' => $a->source ?: 'system',
                    'late' => (bool) $a->late,
                    'half_day' => (bool) $a->half_day,
                ];
            });

        $shifts = ShiftSchedule::with('shift:id,name,office_start_time,office_end_time,color')
            ->where('user_id', $employee->user_id)
            ->orderByDesc('date')
            ->limit(31)
            ->get()
            ->map(fn (ShiftSchedule $s) => [
                'id' => $s->id,
                'date' => $s->date ? Carbon::parse($s->date)->format('D, d M Y') : '—',
                'shift' => $s->shift?->name ?? 'Default',
                'timing' => $s->shift ? "{$s->shift->office_start_time} - {$s->shift->office_end_time}" : '—',
            ]);

        $canManagePermissions = $isSuper || PermissionScope::permission($actor, 'manage_role_permission_setting') === 'all';
        $currentScopes = $user ? PermissionScope::allScopesFor($user) : [];

        return Inertia::render('HR/Employees/Show', [
            'tab' => (string) $request->query('tab', 'profile'),
            'employee' => [
                'id' => $employee->id,
                'user_id' => $employee->user_id,
                'employee_code' => $employee->employee_code ?: ('EMP-' . $employee->user_id),
                'name' => $user?->name ?? 'Unknown',
                'email' => $user?->email ?? '',
                'mobile' => $user?->mobile ?? '',
                'gender' => $user?->gender ?? 'male',
                'status' => $user?->status ?? 'active',
                'image_url' => $user?->image_url,
                'initials' => $user?->initials ?? 'U',
                'country' => $countryName ?: '—',
                'role' => $effectiveRole?->name ?? 'employee',
                'role_label' => $effectiveRole?->display_name ?? 'Employee',
                'is_admin' => $user ? PermissionScope::isSuperAdmin($user) : false,
                'customised_permissions' => (bool) ($user?->customised_permissions ?? false),
                'department' => $employee->department?->name ?? '—',
                'designation' => $employee->designation?->name ?? '—',
                'reporting_manager' => $employee->reportingManager?->name ?? '—',
                'joining_date' => $employee->joining_date?->format('d M Y') ?? '—',
                'last_date' => $employee->last_date?->format('d M Y'),
                'probation_end_date' => $employee->probation_end_date?->format('d M Y'),
                'notice_period_start_date' => $employee->notice_period_start_date?->format('d M Y'),
                'notice_period_end_date' => $employee->notice_period_end_date?->format('d M Y'),
                'is_on_probation' => $employee->probation_end_date ? $employee->probation_end_date->isFuture() : false,
                'is_on_notice' => $employee->notice_period_start_date ? $employee->notice_period_start_date->isPast() : false,
                'date_of_birth' => $employee->date_of_birth?->format('d M Y') ?? '—',
                'employment_type' => $employee->employment_type ?: 'full_time',
                'marital_status' => $employee->marital_status ?: '—',
                'hourly_rate' => $employee->hourly_rate !== null ? (string) $employee->hourly_rate : '—',
                'extension_no' => $employee->extension_no ?: '—',
                'cnic_passport' => $employee->cnic_passport ?: '—',
                'father_husband_name' => $employee->father_husband_name ?: '—',
                'address' => $employee->address ?: '—',
                'about_me' => $employee->about_me ?: '—',
                'skills' => is_array($employee->skills) ? $employee->skills : [],
            ],
            'directReports' => $directReports,
            'documents' => $documents,
            'contacts' => $contacts,
            'quotas' => $quotas,
            'leaves' => $leaves,
            'leaveStats' => [
                'total' => Leave::where('user_id', $employee->user_id)->count(),
                'approved' => Leave::where('user_id', $employee->user_id)->where('status', 'approved')->count(),
                'pending' => Leave::where('user_id', $employee->user_id)->where('status', 'pending')->count(),
                'rejected' => Leave::where('user_id', $employee->user_id)->where('status', 'rejected')->count(),
            ],
            'attendances' => $attendances,
            'attendanceStats' => [
                'total' => Attendance::where('user_id', $employee->user_id)->count(),
                'late' => Attendance::where('user_id', $employee->user_id)->where('late', true)->count(),
                'half_day' => Attendance::where('user_id', $employee->user_id)->where('half_day', true)->count(),
            ],
            'shifts' => $shifts,
            'skills' => DB::table('employee_skills')
                ->join('skills', 'skills.id', '=', 'employee_skills.skill_id')
                ->where('employee_skills.user_id', $employee->user_id)
                ->orderBy('skills.name')
                ->pluck('skills.name')
                ->values(),
            'allSkills' => DB::table('skills')->orderBy('name')->pluck('name')->values(),
            'appreciations' => DB::table('appreciations')
                ->join('awards', 'awards.id', '=', 'appreciations.award_id')
                ->where('appreciations.award_to', $employee->user_id)
                ->orderByDesc('appreciations.award_date')
                ->get(['appreciations.id', 'awards.title as award_title', 'awards.color_code', 'appreciations.award_date', 'appreciations.summary']),
            'passports' => DB::table('passport_details')
                ->leftJoin('countries', 'countries.id', '=', 'passport_details.country_id')
                ->where('passport_details.user_id', $employee->user_id)
                ->orderByDesc('passport_details.id')
                ->get(['passport_details.*', 'countries.nicename as country_name']),
            'visas' => DB::table('visa_details')
                ->leftJoin('countries', 'countries.id', '=', 'visa_details.country_id')
                ->where('visa_details.user_id', $employee->user_id)
                ->orderByDesc('visa_details.id')
                ->get(['visa_details.*', 'countries.nicename as country_name']),
            'countries' => DB::table('countries')->orderBy('nicename')->get(['id', 'nicename']),
            'tickets' => DB::table('tickets')
                ->whereNull('deleted_at')
                ->where(fn ($q) => $q->where('user_id', $employee->user_id)->orWhere('agent_id', $employee->user_id))
                ->orderByDesc('id')
                ->limit(25)
                ->get(['id', 'ticket_number', 'subject', 'status', 'priority', 'created_at']),
            'activities' => collect()
                ->merge(
                    $attendances->take(10)->map(fn ($a) => [
                        'type' => 'attendance',
                        'title' => 'Attendance: ' . ($a['clock_in'] ?? '—') . ' → ' . ($a['clock_out'] ?? '—'),
                        'date' => $a['date'] ?? '—',
                        'meta' => $a['shift'] ?? '',
                    ])
                )
                ->merge(
                    $leaves->take(10)->map(fn ($l) => [
                        'type' => 'leave',
                        'title' => 'Leave (' . ($l['type'] ?? '—') . ') — ' . ucfirst((string) ($l['status'] ?? '')),
                        'date' => $l['date'] ?? '—',
                        'meta' => $l['reason'] ?? '',
                    ])
                )
                ->values()
                ->all(),
            'permissionModules' => $canManagePermissions ? PermissionScope::buildMatrix($currentScopes) : [],
            'roles' => Role::where('name', '!=', 'client')->orderBy('id')->get(['id', 'name', 'display_name']),
            'can' => [
                'edit_profile' => $isSuper || PermissionScope::matchesRecord(PermissionScope::permission($actor, 'edit_employees'), $actor?->id, $employee->user_id, $employee->added_by),
                'change_role' => $isSuper || PermissionScope::permission($actor, 'change_employee_role') === 'all',
                'manage_permissions' => $canManagePermissions,
                'view_documents' => $canViewDocs,
                'manage_documents' => $isSuper || PermissionScope::matchesRecord(PermissionScope::permission($actor, 'add_documents'), $actor?->id, $employee->user_id, $employee->added_by),
                'edit_documents' => $isSuper || PermissionScope::matchesRecord(PermissionScope::permission($actor, 'edit_documents'), $actor?->id, $employee->user_id, $employee->added_by),
                'delete_documents' => $isSuper || PermissionScope::matchesRecord(PermissionScope::permission($actor, 'delete_documents'), $actor?->id, $employee->user_id, $employee->added_by),
                'manage_contacts' => $canManageContacts,
                'view_shifts' => $isSuper || PermissionScope::permission($actor, 'view_shift_roster') !== 'none' || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all',
                'view_leaves_quota' => PermissionScope::permission($actor, 'view_leaves_taken') !== 'none' || $canUpdateLeaveQuota || (int) $employee->user_id === (int) $actor?->id,
                'update_leaves_quota' => $canUpdateLeaveQuota,
            ],
        ]);
    }

    public function store(StoreEmployeeRequest $request): RedirectResponse
    {
        $this->directory->createEmployee($request->validated(), $request->file('image'), $request->user()?->id);

        return back()->with('success', 'Employee saved successfully.');
    }

    public function update(UpdateEmployeeRequest $request, Employee $employee): RedirectResponse
    {
        $this->directory->updateEmployee($employee, $request->validated(), $request->file('image'));

        return back()->with('success', 'Employee updated successfully.');
    }

    public function destroy(Request $request, Employee $employee): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $delScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_employees');
        if (!PermissionScope::matchesRecord($delScope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403, 'You do not have permission to deactivate/delete this employee.');
        }

        if ($employee->user && (int) $employee->user_id === (int) $actor?->id) {
            return back()->withErrors(['employee' => 'You cannot delete your own account.']);
        }

        DB::transaction(function () use ($employee) {
            if ($employee->user) {
                $employee->user->update(['status' => 'inactive', 'login_allowed' => false]);
            }
            $employee->update(['last_date' => $employee->last_date ?? now()->toDateString()]);
        });

        return back()->with('success', 'Employee marked as inactive and exit date recorded.');
    }

    public function profileDetails(Request $request, Employee $employee, LeaveBalanceService $balances): JsonResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canUpdateLeaveQuota = $isSuper
            || PermissionScope::permission($actor, 'update_leaves_quota') === 'all'
            || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';

        $documents = EmployeeDocument::where('user_id', $employee->user_id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (EmployeeDocument $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'filename' => $d->filename,
                'url' => $d->hashname ? asset('storage/' . $d->hashname) : null,
                'download_url' => "/employees/{$employee->id}/documents/{$d->id}/download",
                'created_at' => $d->created_at?->format('d M Y'),
            ]);

        $contacts = EmployeeEmergencyContact::where('user_id', $employee->user_id)
            ->orderByDesc('id')
            ->get(['id', 'name', 'relationship', 'mobile', 'email', 'address']);

        $quotas = array_map(function (array $row) {
            unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
            return $row;
        }, $balances->forUser($employee->user_id, null, null, $canUpdateLeaveQuota));

        $recentLeaves = Leave::with('leaveType:id,name,color')
            ->where('user_id', $employee->user_id)
            ->orderByDesc('leave_date')
            ->limit(10)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'type' => $l->leaveType?->name ?? '—',
                'color' => $l->leaveType?->color ?? '#2563eb',
                'date' => $l->leave_date?->format('d M Y') ?? '—',
                'duration' => $l->duration,
                'status' => $l->status,
            ]);

        return response()->json([
            'documents' => $documents,
            'contacts' => $contacts,
            'quotas' => $quotas,
            'recent_leaves' => $recentLeaves,
            'can_update_quotas' => $canUpdateLeaveQuota,
        ]);
    }

    public function invite(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'unique:users,email'],
            'name' => ['nullable', 'string', 'max:255'],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        $name = trim((string) ($data['name'] ?? '')) ?: strstr($data['email'], '@', true) ?: $data['email'];
        $employee = $this->directory->createEmployee([
            'name' => $name,
            'email' => $data['email'],
            'password' => \Illuminate\Support\Str::random(12),
            'status' => 'active',
            'login_allowed' => true,
        ], null, $request->user()?->id);

        if (class_exists(\App\Modules\Core\Notifications\Services\SystemNotificationService::class)) {
            app(\App\Modules\Core\Notifications\Services\SystemNotificationService::class)->notifyUsers(
                [$employee->user_id],
                'Workspace Invitation',
                $data['message'] ?? 'You have been invited to join Badar Expo ERP.',
                '/dashboard'
            );
        }

        return back()->with('success', "Invitation sent to {$data['email']}.");
    }

    public function syncSkills(Request $request, Employee $employee): RedirectResponse
    {
        $data = $request->validate([
            'skills' => ['array'],
            'skills.*' => ['string', 'max:100'],
        ]);

        $skillIds = [];
        foreach ($data['skills'] ?? [] as $rawName) {
            $name = trim($rawName);
            if ($name === '') {
                continue;
            }
            $existing = DB::table('skills')->where('name', $name)->first();
            if ($existing) {
                $skillIds[] = $existing->id;
            } else {
                $skillIds[] = DB::table('skills')->insertGetId([
                    'name' => $name,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        DB::table('employee_skills')->where('user_id', $employee->user_id)->delete();
        foreach (array_unique($skillIds) as $sid) {
            DB::table('employee_skills')->insert([
                'user_id' => $employee->user_id,
                'skill_id' => $sid,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return back()->with('success', 'Employee skills updated.');
    }

    public function storePassport(Request $request, Employee $employee): RedirectResponse
    {
        $data = $request->validate([
            'passport_number' => ['required', 'string', 'max:100'],
            'issue_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date'],
            'country_id' => ['nullable', 'integer'],
        ]);

        DB::table('passport_details')->insert([
            'user_id' => $employee->user_id,
            'passport_number' => $data['passport_number'],
            'issue_date' => $data['issue_date'] ?? null,
            'expiry_date' => $data['expiry_date'] ?? null,
            'country_id' => $data['country_id'] ?? null,
            'added_by' => $request->user()?->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('success', 'Passport added.');
    }

    public function destroyPassport(Employee $employee, int $passportId): RedirectResponse
    {
        DB::table('passport_details')->where('id', $passportId)->where('user_id', $employee->user_id)->delete();
        return back()->with('success', 'Passport deleted.');
    }

    public function storeVisa(Request $request, Employee $employee): RedirectResponse
    {
        $data = $request->validate([
            'visa_number' => ['required', 'string', 'max:100'],
            'issue_date' => ['nullable', 'date'],
            'expiry_date' => ['nullable', 'date'],
            'country_id' => ['nullable', 'integer'],
        ]);

        DB::table('visa_details')->insert([
            'user_id' => $employee->user_id,
            'visa_number' => $data['visa_number'],
            'issue_date' => $data['issue_date'] ?? null,
            'expiry_date' => $data['expiry_date'] ?? null,
            'country_id' => $data['country_id'] ?? null,
            'added_by' => $request->user()?->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('success', 'Visa added.');
    }

    public function destroyVisa(Employee $employee, int $visaId): RedirectResponse
    {
        DB::table('visa_details')->where('id', $visaId)->where('user_id', $employee->user_id)->delete();
        return back()->with('success', 'Visa deleted.');
    }
}
