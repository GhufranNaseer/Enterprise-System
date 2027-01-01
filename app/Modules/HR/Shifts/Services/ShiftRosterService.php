<?php

namespace App\Modules\HR\Shifts\Services;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Shifts\Models\Shift;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;

class ShiftRosterService
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    /**
     * @return array<string, mixed>
     */
    public function buildMonthlyRoster(
        ?User $actor,
        int $year,
        int $month,
        ?int $departmentId,
        ?int $employeeId,
        string $search
    ): array {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $todayStr = Carbon::now($tz)->format('Y-m-d');
        $start = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->startOfDay();
        $end = $start->copy()->endOfMonth()->endOfDay();
        $daysInMonth = $start->daysInMonth;

        $setting = AttendanceSetting::with('defaultShift')->first();
        $openDays = $this->policy->resolveOpenDays($setting);
        $defaultShift = $setting?->defaultShift ?? Shift::whereNot('name', 'like', '%Day Off%')->first();

        $isSuper = PermissionScope::isSuperAdmin($actor);
        $canManage = $isSuper || PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $rosterScope = ($isSuper || $canManage) ? 'all' : PermissionScope::permission($actor, 'view_shift_roster');
        $managedUserIds = PermissionScope::managedUserIds($actor);

        $empQuery = Employee::query()
            ->with(['user:id,name,email,image,status', 'department:id,name', 'designation:id,name'])
            ->whereHas('user', fn ($u) => $u->where('status', 'active'));

        $this->policy->applyEmployeeVisibilityScope($empQuery, $rosterScope, $actor, $managedUserIds);

        if ($departmentId) {
            $empQuery->where('department_id', $departmentId);
        }
        if ($employeeId) {
            $empQuery->where('user_id', $employeeId);
        }
        if ($search !== '') {
            $empQuery->where(fn ($q) => $q->where('employee_code', 'like', "%{$search}%")
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")));
        }

        $employees = $empQuery->orderBy('id')->get();
        $userIds = $employees->pluck('user_id')->filter()->map(fn ($id) => (int) $id)->values()->all();

        $dayHeaders = [];
        for ($d = 1; $d <= $daysInMonth; $d++) {
            $dc = Carbon::create($year, $month, $d, 0, 0, 0, $tz);
            $dayHeaders[] = [
                'day' => $d,
                'date' => $dc->format('Y-m-d'),
                'weekday' => $dc->format('D'),
                'is_today' => $dc->format('Y-m-d') === $todayStr,
                'is_weekend' => !$this->policy->isOpenDay($dc, $openDays),
            ];
        }

        $holidays = Holiday::whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->get()
            ->keyBy(fn (Holiday $h) => $h->date?->format('Y-m-d') ?? '');

        $leavesByUserDate = [];
        $schedulesByUserDate = [];

        if (!empty($userIds)) {
            $leaves = Leave::with('leaveType:id,name,color')
                ->whereIn('user_id', $userIds)
                ->where('status', 'approved')
                ->whereBetween('leave_date', [$start->toDateString(), $end->toDateString()])
                ->get();

            foreach ($leaves as $l) {
                $d = $l->leave_date?->format('Y-m-d') ?? '';
                $leavesByUserDate[(int) $l->user_id][$d] = [
                    'leave_type' => $l->leaveType?->name ?? 'Leave',
                    'duration' => $l->duration,
                ];
            }

            $schedules = ShiftSchedule::with('shift')
                ->whereIn('user_id', $userIds)
                ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
                ->get();

            foreach ($schedules as $s) {
                $d = $s->date?->format('Y-m-d') ?? '';
                $schedulesByUserDate[(int) $s->user_id][$d] = $s;
            }
        }

        $rows = [];
        $scheduledCount = 0;

        foreach ($employees as $emp) {
            $uid = (int) $emp->user_id;
            $cells = [];

            for ($day = 1; $day <= $daysInMonth; $day++) {
                $dc = Carbon::create($year, $month, $day, 0, 0, 0, $tz);
                $dateStr = $dc->format('Y-m-d');
                /** @var ShiftSchedule|null $sch */
                $sch = $schedulesByUserDate[$uid][$dateStr] ?? null;
                $leave = $leavesByUserDate[$uid][$dateStr] ?? null;
                $holiday = $holidays->get($dateStr);

                if ($sch && $sch->shift) {
                    $scheduledCount++;
                    $isDayOff = str_contains(strtolower($sch->shift->name), 'day off');
                    $cells[$day] = [
                        'type' => $isDayOff ? 'day_off_override' : 'scheduled',
                        'schedule_id' => $sch->id,
                        'shift_id' => $sch->shift_id,
                        'label' => $sch->shift->short_code ?: substr($sch->shift->name, 0, 3),
                        'shift_name' => $sch->shift->name,
                        'color' => $sch->shift->color ?: '#2563eb',
                        'timing' => $isDayOff ? 'Day Off' : (substr((string) $sch->shift->office_start_time, 0, 5) . '–' . substr((string) $sch->shift->office_end_time, 0, 5)),
                        'remarks' => $sch->remarks,
                    ];
                } elseif ($leave) {
                    $cells[$day] = [
                        'type' => 'leave',
                        'label' => $leave['duration'] === 'half day' ? 'HL' : 'LV',
                        'shift_name' => 'On Leave: ' . $leave['leave_type'],
                        'color' => '#d97706',
                        'timing' => $leave['duration'],
                    ];
                } elseif ($holiday) {
                    $cells[$day] = [
                        'type' => 'holiday',
                        'label' => 'HOL',
                        'shift_name' => $holiday->occasion,
                        'color' => '#dc2626',
                        'timing' => 'Holiday',
                    ];
                } elseif (!$this->policy->isOpenDay($dc, $openDays)) {
                    $cells[$day] = [
                        'type' => 'weekly_off',
                        'label' => 'OFF',
                        'shift_name' => 'Weekly Rest Day',
                        'color' => '#64748b',
                        'timing' => 'Off',
                    ];
                } else {
                    $cells[$day] = [
                        'type' => 'default',
                        'shift_id' => $defaultShift?->id,
                        'label' => $defaultShift?->short_code ?: 'GS',
                        'shift_name' => ($defaultShift?->name ?? 'General Shift') . ' (Default)',
                        'color' => $defaultShift?->color ?: '#2563eb',
                        'timing' => $defaultShift
                            ? (substr((string) $defaultShift->office_start_time, 0, 5) . '–' . substr((string) $defaultShift->office_end_time, 0, 5))
                            : '09:00–17:30',
                    ];
                }
            }

            $rows[] = [
                'user_id' => $uid,
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: ('EMP-' . $uid),
                'name' => $emp->user?->name ?? 'Employee',
                'image_url' => $emp->user?->image_url,
                'initials' => $emp->user?->initials ?? 'U',
                'department' => $emp->department?->name ?? '—',
                'designation' => $emp->designation?->name ?? '—',
                'days' => $cells,
            ];
        }

        return [
            'daysInMonth' => $daysInMonth,
            'dayHeaders' => $dayHeaders,
            'rosterRows' => $rows,
            'scheduledOverridesCount' => $scheduledCount,
        ];
    }
}
