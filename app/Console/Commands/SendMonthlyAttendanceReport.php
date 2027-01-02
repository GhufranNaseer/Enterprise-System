<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Reports\Services\AttendanceReportService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SendMonthlyAttendanceReport extends Command
{
    protected $signature = 'hr:send-monthly-attendance-report';
    protected $description = 'Generate monthly attendance summary and notify HR/Admin users.';

    public function handle(AttendanceReportService $reportService, SystemNotificationService $notifications): int
    {
        $setting = AttendanceSetting::first();
        if ($setting && !$setting->monthly_report) {
            $this->info('Monthly attendance report is disabled in Attendance Settings.');
            return self::SUCCESS;
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $now = Carbon::now($tz);
        $startDate = $now->copy()->startOfMonth()->toDateString();
        $endDate = $now->toDateString();

        $targetRoles = ($setting && !empty($setting->monthly_report_roles))
            ? $setting->monthly_report_roles
            : ['admin', 'Super Admin', 'human-resource'];

        $selectedIds = ($setting && is_array($setting->selected_report_employees))
            ? array_filter(array_map('intval', $setting->selected_report_employees))
            : [];

        $admins = User::where('status', 'active')
            ->where(function ($q) use ($targetRoles, $selectedIds) {
                $q->whereHas('roles', fn ($rq) => $rq->whereIn('name', $targetRoles));
                if ($selectedIds !== []) {
                    $q->orWhereIn('id', $selectedIds);
                }
            })
            ->get();

        if ($admins->isEmpty()) {
            return self::SUCCESS;
        }

        $report = $reportService->generate($admins->first(), $startDate, $endDate, null, null, null, '');
        $totals = $report['totals'];

        $notifications->notifyUsers(
            $admins,
            'monthly-attendance-report',
            "Monthly Attendance Report ({$now->format('F Y')})",
            "Evaluated {$totals['employees']} employees: {$totals['present']} present, {$totals['late']} late, {$totals['absent']} absent.",
            '/reports?tab=attendance'
        );

        $this->info("Monthly attendance report notification sent to {$admins->count()} admins.");
        return self::SUCCESS;
    }
}
