<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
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
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $now = Carbon::now($tz);
        $startDate = $now->copy()->startOfMonth()->toDateString();
        $endDate = $now->toDateString();

        $admins = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['admin', 'Super Admin', 'human-resource']))
            ->where('status', 'active')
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
