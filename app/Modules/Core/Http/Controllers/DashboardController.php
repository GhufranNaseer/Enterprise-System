<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $tab = in_array($request->query('tab'), ['overview', 'hr', 'my-space'], true)
            ? (string) $request->query('tab')
            : 'overview';

        $range = in_array($request->query('range'), ['7d', '30d', '90d', '6m'], true)
            ? (string) $request->query('range')
            : '30d';

        $days = match ($range) {
            '7d' => 7,
            '30d' => 30,
            '90d' => 90,
            '6m' => 180,
        };

        $todayPkt = Carbon::now('Asia/Karachi')->startOfDay();
        $today = $todayPkt->copy();
        $startDate = $todayPkt->copy()->subDays($days - 1)->startOfDay()->setTimezone('UTC');
        $endDate = $todayPkt->copy()->endOfDay()->setTimezone('UTC');
        $todayStartUtc = $todayPkt->copy()->startOfDay()->setTimezone('UTC');
        $todayEndUtc = $todayPkt->copy()->endOfDay()->setTimezone('UTC');

        // Core live counts
        $totalEmployees = Employee::query()
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->count();

        $totalDepartments = Department::query()->count();

        $attendanceBase = Attendance::query()
            ->whereBetween('clock_in_time', [$startDate, $endDate]);

        $attendanceCount = (clone $attendanceBase)->count();
        $lateCount = (clone $attendanceBase)->where('late', true)->count();
        $halfDayCount = (clone $attendanceBase)->where('half_day', true)->count();

        $todayAttendance = Attendance::query()
            ->whereBetween('clock_in_time', [$todayStartUtc, $todayEndUtc])
            ->count();

        $todayLate = Attendance::query()
            ->whereBetween('clock_in_time', [$todayStartUtc, $todayEndUtc])
            ->where('late', true)
            ->count();

        $pendingLeavesTotal = Leave::query()
            ->where('status', 'pending')
            ->count();

        $approvedLeavesInRange = Leave::query()
            ->where('status', 'approved')
            ->whereBetween('leave_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->count();

        $rejectedLeavesInRange = Leave::query()
            ->where('status', 'rejected')
            ->whereBetween('leave_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->count();

        $upcomingHolidays = Holiday::query()
            ->whereDate('date', '>=', $today->toDateString())
            ->orderBy('date')
            ->limit(6)
            ->get()
            ->map(fn (Holiday $h) => [
                'id' => $h->id,
                'occasion' => $h->occasion,
                'date' => $h->date?->format('Y-m-d'),
                'dateLabel' => $h->date?->format('D, d M Y'),
                'daysAway' => $h->date ? max(0, (int) $today->diffInDays($h->date, false)) : 0,
            ])
            ->values();

        // Attendance trend grouped by date (7d/30d) or month (90d/6m)
        $attendanceTrend = $this->buildAttendanceTrend($startDate, $endDate, $range);

        // Department headcount (top 8 active departments)
        $departmentHeadcount = Department::query()
            ->withCount(['employees' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('status', 'active'))])
            ->having('employees_count', '>', 0)
            ->orderByDesc('employees_count')
            ->limit(8)
            ->get()
            ->map(fn (Department $d) => [
                'department' => $d->name,
                'count' => (int) $d->employees_count,
            ])
            ->values();

        // Pending leaves queue for managers/admins
        $pendingLeaves = Leave::query()
            ->with(['user:id,name,email,image', 'leaveType:id,name,color'])
            ->where('status', 'pending')
            ->orderByDesc('created_at')
            ->limit(8)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'employeeName' => $l->user?->name ?? 'Unknown',
                'employeeImage' => $l->user?->image_url,
                'userId' => $l->user_id,
                'leaveType' => $l->leaveType?->name ?? 'Leave',
                'color' => $l->leaveType?->color ?? '#2563eb',
                'date' => $l->leave_date?->format('d M Y'),
                'duration' => $l->duration ?? 'full_day',
                'reason' => $l->reason ?? '',
            ])
            ->values();

        // Recent leaves in selected range
        $recentLeaves = Leave::query()
            ->with(['user:id,name,email,image', 'leaveType:id,name,color'])
            ->whereBetween('leave_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderByDesc('leave_date')
            ->limit(8)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'employeeName' => $l->user?->name ?? 'Unknown',
                'employeeImage' => $l->user?->image_url,
                'userId' => $l->user_id,
                'leaveType' => $l->leaveType?->name ?? 'Leave',
                'date' => $l->leave_date?->format('d M Y'),
                'status' => $l->status,
                'duration' => $l->duration ?? 'full_day',
            ])
            ->values();

        // HR milestones (next 30 days)
        $activeEmployees = Employee::query()
            ->with(['user:id,name,email,image,status', 'department:id,name'])
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->get();

        $upcomingBirthdays = $this->findUpcomingAnnualDates($activeEmployees, 'date_of_birth', $today, 30);
        $workAnniversaries = $this->findUpcomingAnnualDates($activeEmployees, 'joining_date', $today, 30);

        $lifecycleAlerts = $activeEmployees
            ->flatMap(function (Employee $emp) use ($today) {
                $items = [];
                $checks = [
                    'probation_end_date' => 'Probation Ending',
                    'contract_end_date' => 'Contract Ending',
                    'notice_period_end_date' => 'Notice Period',
                    'internship_end_date' => 'Internship Ending',
                ];
                foreach ($checks as $field => $label) {
                    $date = $emp->{$field};
                    if (! $date) {
                        continue;
                    }
                    $diff = (int) $today->diffInDays($date, false);
                    if ($diff >= 0 && $diff <= 45) {
                        $items[] = [
                            'id' => "{$emp->id}-{$field}",
                            'userId' => $emp->user_id,
                            'name' => $emp->user?->name ?? 'Unknown',
                            'image' => $emp->user?->image_url,
                            'department' => $emp->department?->name ?? '—',
                            'label' => $label,
                            'date' => $date->format('d M Y'),
                            'daysAway' => $diff,
                        ];
                    }
                }

                return $items;
            })
            ->sortBy('daysAway')
            ->take(8)
            ->values();

        $shifts = Shift::query()
            ->orderBy('name')
            ->get()
            ->map(fn (Shift $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'startTime' => $s->office_start_time,
                'endTime' => $s->office_end_time,
                'lateMarkAfter' => $s->late_mark_duration,
                'halfDayMark' => $s->halfday_mark_time,
            ])
            ->values();

        // My Space data for current logged-in user
        $approvedLeaveCounts = Leave::query()
            ->where('user_id', $user->id)
            ->where('status', 'approved')
            ->whereYear('leave_date', $today->year)
            ->get(['leave_type_id', 'duration'])
            ->groupBy('leave_type_id')
            ->map(fn ($items) => $items->sum(fn (Leave $l) => in_array($l->duration, ['half day', 'half_day'], true) ? 0.5 : 1.0));

        $myQuotas = EmployeeLeaveQuota::query()
            ->with('leaveType:id,name,color,show_counter_on_create')
            ->where('user_id', $user->id)
            ->whereHas('leaveType', fn ($q) => $q->where('show_counter_on_create', true))
            ->get()
            ->map(function (EmployeeLeaveQuota $q) use ($approvedLeaveCounts) {
                $allowed = (float) ($q->allocated_days ?? 0);
                $taken = (float) ($approvedLeaveCounts->get($q->leave_type_id, 0.0));

                return [
                    'id' => $q->id,
                    'leaveType' => $q->leaveType?->name ?? 'Leave',
                    'color' => $q->leaveType?->color ?? '#2563eb',
                    'allowed' => $allowed,
                    'used' => $taken,
                    'remaining' => max(0, $allowed - $taken),
                ];
            })
            ->values();

        $myAttendance = Attendance::query()
            ->where('user_id', $user->id)
            ->orderByDesc('clock_in_time')
            ->limit(6)
            ->get()
            ->map(fn (Attendance $a) => [
                'id' => $a->id,
                'date' => $a->clock_in_time?->format('D, d M Y'),
                'clockIn' => $a->clock_in_time?->format('h:i A'),
                'clockOut' => $a->clock_out_time?->format('h:i A') ?? '—',
                'late' => (bool) $a->late,
                'halfDay' => (bool) $a->half_day,
                'workFrom' => $a->working_from ?: ($a->work_from_type ?: 'Office'),
            ])
            ->values();

        $myLeaves = Leave::query()
            ->with('leaveType:id,name,color')
            ->where('user_id', $user->id)
            ->orderByDesc('leave_date')
            ->limit(6)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'leaveType' => $l->leaveType?->name ?? 'Leave',
                'date' => $l->leave_date?->format('d M Y'),
                'status' => $l->status,
                'duration' => $l->duration ?? 'full_day',
            ])
            ->values();

        // Determine latest attendance date so user understands historical gaps
        $latestAttendanceDate = Attendance::query()->max('clock_in_time');

        return Inertia::render('Dashboard/Index', [
            'filters' => [
                'tab' => $tab,
                'range' => $range,
            ],
            'kpis' => [
                'activeEmployees' => $totalEmployees,
                'departments' => $totalDepartments,
                'todayAttendance' => $todayAttendance,
                'todayLate' => $todayLate,
                'attendanceInRange' => $attendanceCount,
                'lateInRange' => $lateCount,
                'halfDayInRange' => $halfDayCount,
                'pendingLeaves' => $pendingLeavesTotal,
                'approvedLeavesInRange' => $approvedLeavesInRange,
                'rejectedLeavesInRange' => $rejectedLeavesInRange,
                'upcomingHolidaysCount' => $upcomingHolidays->count(),
            ],
            'attendanceTrend' => $attendanceTrend,
            'departmentHeadcount' => $departmentHeadcount,
            'leaveStatusBreakdown' => [
                ['status' => 'Approved', 'count' => $approvedLeavesInRange],
                ['status' => 'Pending', 'count' => $pendingLeavesTotal],
                ['status' => 'Rejected', 'count' => $rejectedLeavesInRange],
            ],
            'pendingLeaves' => $pendingLeaves,
            'recentLeaves' => $recentLeaves,
            'upcomingHolidays' => $upcomingHolidays,
            'upcomingBirthdays' => $upcomingBirthdays,
            'workAnniversaries' => $workAnniversaries,
            'lifecycleAlerts' => $lifecycleAlerts,
            'shifts' => $shifts,
            'mySpace' => [
                'quotas' => $myQuotas,
                'attendance' => $myAttendance,
                'leaves' => $myLeaves,
            ],
            'meta' => [
                'rangeLabel' => match ($range) {
                    '7d' => 'Last 7 days',
                    '30d' => 'Last 30 days',
                    '90d' => 'Last 90 days',
                    '6m' => 'Last 6 months',
                },
                'latestAttendanceDate' => $latestAttendanceDate
                    ? Carbon::parse($latestAttendanceDate)->format('d M Y')
                    : null,
            ],
        ]);
    }

    /**
     * @return array<int, array{label: string, present: int, late: int, halfDay: int}>
     */
    private function buildAttendanceTrend(Carbon $startDate, Carbon $endDate, string $range): array
    {
        $rows = Attendance::query()
            ->whereBetween('clock_in_time', [$startDate, $endDate])
            ->get(['clock_in_time', 'late', 'half_day']);

        if (in_array($range, ['7d', '30d'], true)) {
            $grouped = $rows->groupBy(fn (Attendance $a) => $a->clock_in_time?->format('Y-m-d') ?? '');
            $series = [];
            $cursor = $startDate->copy();
            while ($cursor->lte($endDate)) {
                $key = $cursor->format('Y-m-d');
                $bucket = $grouped->get($key, collect());
                $series[] = [
                    'label' => $range === '7d' ? $cursor->format('D') : $cursor->format('d M'),
                    'present' => $bucket->count(),
                    'late' => $bucket->where('late', true)->count(),
                    'halfDay' => $bucket->where('half_day', true)->count(),
                ];
                $cursor->addDay();
            }

            return $series;
        }

        // Monthly buckets for 90d / 6m
        $grouped = $rows->groupBy(fn (Attendance $a) => $a->clock_in_time?->format('Y-m') ?? '');
        $series = [];
        $cursor = $startDate->copy()->startOfMonth();
        while ($cursor->lte($endDate)) {
            $key = $cursor->format('Y-m');
            $bucket = $grouped->get($key, collect());
            $series[] = [
                'label' => $cursor->format('M Y'),
                'present' => $bucket->count(),
                'late' => $bucket->where('late', true)->count(),
                'halfDay' => $bucket->where('half_day', true)->count(),
            ];
            $cursor->addMonth();
        }

        return $series;
    }

    /**
     * @param  Collection<int, Employee>  $employees
     * @return array<int, array<string, mixed>>
     */
    private function findUpcomingAnnualDates(Collection $employees, string $field, Carbon $today, int $windowDays): array
    {
        return $employees
            ->map(function (Employee $emp) use ($field, $today, $windowDays) {
                $raw = $emp->{$field};
                if (! $raw) {
                    return null;
                }
                $next = Carbon::createFromDate($today->year, $raw->month, min($raw->day, 28))->startOfDay();
                if ($next->lt($today)) {
                    $next->addYear();
                }
                $diff = (int) $today->diffInDays($next, false);
                if ($diff > $windowDays) {
                    return null;
                }

                return [
                    'id' => $emp->id,
                    'userId' => $emp->user_id,
                    'name' => $emp->user?->name ?? 'Unknown',
                    'image' => $emp->user?->image_url,
                    'department' => $emp->department?->name ?? '—',
                    'date' => $next->format('d M'),
                    'daysAway' => $diff,
                    'years' => $field === 'joining_date' ? max(0, $next->year - $raw->year) : null,
                ];
            })
            ->filter()
            ->sortBy('daysAway')
            ->take(6)
            ->values()
            ->all();
    }
}
