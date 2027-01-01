<?php

namespace App\Modules\HR\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Reports\Services\AttendanceReportService;
use App\Modules\HR\Reports\Services\LeaveReportService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly AttendanceReportService $attendanceReport,
        private readonly LeaveReportService $leaveReport
    ) {}

    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canAttReport = $isSuper || PermissionScope::permission($actor, 'view_attendance_report') !== 'none';
        $canLeaveReport = $isSuper || PermissionScope::permission($actor, 'view_leave_report') !== 'none';

        if (!$canAttReport && !$canLeaveReport) {
            abort(403, 'You do not have permission to view HR reports.');
        }

        $defaultTab = $canAttReport ? 'attendance' : 'leaves';
        $tab = (string) $request->query('tab', $defaultTab);
        if (!in_array($tab, ['attendance', 'leaves'], true)) {
            $tab = $defaultTab;
        }
        if ($tab === 'attendance' && !$canAttReport) {
            $tab = 'leaves';
        }
        if ($tab === 'leaves' && !$canLeaveReport) {
            $tab = 'attendance';
        }

        $now = Carbon::now('Asia/Karachi');
        $startDate = (string) $request->query('start_date', $now->copy()->startOfMonth()->toDateString());
        $endDate = (string) $request->query('end_date', $now->toDateString());
        $employeeId = is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $designationId = is_numeric($request->query('designation_id')) ? (int) $request->query('designation_id') : null;
        $search = trim((string) $request->query('search', ''));

        $attendanceData = $canAttReport
            ? $this->attendanceReport->generate($actor, $startDate, $endDate, $employeeId, $departmentId, $designationId, $search)
            : ['rows' => [], 'period_days' => 0, 'totals' => ['employees' => 0, 'present' => 0, 'late' => 0, 'half_day' => 0, 'leaves' => 0, 'absent' => 0, 'total_hours' => '0h 00m']];

        $leaveData = $canLeaveReport
            ? $this->leaveReport->generate($actor, $startDate, $endDate, $employeeId, $departmentId, $search)
            : ['rows' => [], 'totals' => ['employees' => 0, 'approved_days' => 0, 'pending_days' => 0, 'upcoming_days' => 0, 'paid_days' => 0, 'unpaid_days' => 0]];

        $employees = Employee::with(['user:id,name,status', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'))
            ->orderBy('id')
            ->get()
            ->map(fn (Employee $e) => [
                'id' => $e->user_id,
                'name' => $e->user?->name ?? 'Employee',
                'code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                'designation' => $e->designation?->name ?? '',
            ]);

        return Inertia::render('HR/Reports/Index', [
            'tab' => $tab,
            'attendanceReport' => $attendanceData,
            'leaveReport' => $leaveData,
            'filters' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'employee_id' => $employeeId,
                'department_id' => $departmentId,
                'designation_id' => $designationId,
                'search' => $search,
            ],
            'options' => fn () => [
                'employees' => $employees,
                'departments' => Department::orderBy('name')->get(['id', 'name']),
                'designations' => Designation::orderBy('name')->get(['id', 'name']),
            ],
            'can' => [
                'attendance_report' => $canAttReport,
                'leave_report' => $canLeaveReport,
            ],
        ]);
    }

    public function exportAttendance(Request $request): StreamedResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'view_attendance_report') === 'none') {
            abort(403);
        }

        $now = Carbon::now('Asia/Karachi');
        $startDate = (string) $request->query('start_date', $now->copy()->startOfMonth()->toDateString());
        $endDate = (string) $request->query('end_date', $now->toDateString());
        $employeeId = is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $designationId = is_numeric($request->query('designation_id')) ? (int) $request->query('designation_id') : null;
        $search = trim((string) $request->query('search', ''));

        $report = $this->attendanceReport->generate($actor, $startDate, $endDate, $employeeId, $departmentId, $designationId, $search);
        $filename = "attendance-report-{$startDate}-to-{$endDate}.csv";

        return response()->streamDownload(function () use ($report) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Employee Code', 'Employee', 'Department', 'Designation',
                'Working Days', 'Present', 'On Time', 'Late', 'Half Day',
                'Approved Leaves', 'Holidays / Off', 'Absent', 'Hours Worked',
                'Deductions', 'Net Payable Days',
            ]);
            foreach ($report['rows'] as $r) {
                fputcsv($out, [
                    $r['employee_code'], $r['name'], $r['department'], $r['designation'],
                    $r['working_days'], $r['present'], $r['on_time'], $r['late'], $r['half_day'],
                    $r['leaves'], $r['holidays_and_off'], $r['absent'], $r['total_hours'],
                    $r['deductions'], $r['net_payable_days'],
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function exportLeaves(Request $request): StreamedResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'view_leave_report') === 'none') {
            abort(403);
        }

        $now = Carbon::now('Asia/Karachi');
        $startDate = (string) $request->query('start_date', $now->copy()->startOfMonth()->toDateString());
        $endDate = (string) $request->query('end_date', $now->toDateString());
        $employeeId = is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $search = trim((string) $request->query('search', ''));

        $report = $this->leaveReport->generate($actor, $startDate, $endDate, $employeeId, $departmentId, $search, 'csv');
        $filename = "leave-report-{$startDate}-to-{$endDate}.csv";

        return response()->streamDownload(function () use ($report) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Employee Code', 'Employee', 'Department', 'Designation',
                'Approved Days', 'Paid Days', 'Unpaid Days', 'Pending Days',
                'Upcoming Days', 'Quota Allocated', 'Quota Remaining',
            ]);
            foreach ($report['rows'] as $r) {
                fputcsv($out, [
                    $r['employee_code'], $r['name'], $r['department'], $r['designation'],
                    $r['approved_days'], $r['paid_days'], $r['unpaid_days'], $r['pending_days'],
                    $r['upcoming_days'], $r['quota_allocated'], $r['quota_remaining'],
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function employeeLeaveBreakdown(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $scope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_leave_report');
        $emp = Employee::where('user_id', $user->id)->first();
        $isDirectReport = $actor && $emp && (int) $emp->reporting_manager_id === (int) $actor->id;

        if (!$isSuper && !PermissionScope::matchesRecord($scope, $actor?->id, $user->id, $emp?->added_by, $isDirectReport)) {
            abort(403);
        }

        $now = Carbon::now('Asia/Karachi');
        $startDate = (string) $request->query('start_date', $now->copy()->startOfMonth()->toDateString());
        $endDate = (string) $request->query('end_date', $now->toDateString());

        return response()->json($this->leaveReport->employeeBreakdown($user, $startDate, $endDate));
    }

    public function employeeAttendanceBreakdown(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $scope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance_report');
        $emp = Employee::where('user_id', $user->id)->first();
        $isDirectReport = $actor && $emp && (int) $emp->reporting_manager_id === (int) $actor->id;

        if (!$isSuper && !PermissionScope::matchesRecord($scope, $actor?->id, $user->id, $emp?->added_by, $isDirectReport)) {
            abort(403);
        }

        $now = Carbon::now('Asia/Karachi');
        $startDate = (string) $request->query('start_date', $now->copy()->startOfMonth()->toDateString());
        $endDate = (string) $request->query('end_date', $now->toDateString());

        return response()->json($this->attendanceReport->employeeBreakdown($user, $startDate, $endDate));
    }
}
