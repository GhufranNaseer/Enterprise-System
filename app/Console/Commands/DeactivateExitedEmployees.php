<?php

namespace App\Console\Commands;

use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use Carbon\Carbon;
use Illuminate\Console\Command;

class DeactivateExitedEmployees extends Command
{
    protected $signature = 'hr:deactivate-exited-employees';
    protected $description = 'Automatically deactivate employees whose exit date (last_date) is today or in the past.';

    public function handle(): int
    {
        $todayStr = Carbon::now(AttendancePolicyService::COMPANY_TIMEZONE)->toDateString();

        $exited = Employee::with('user')
            ->whereNotNull('last_date')
            ->whereDate('last_date', '<=', $todayStr)
            ->whereHas('user', fn ($u) => $u->where('status', 'active'))
            ->get();

        $count = 0;
        foreach ($exited as $emp) {
            if ($emp->user) {
                $emp->user->update([
                    'status' => 'inactive',
                    'login_allowed' => false,
                ]);
                $count++;
            }
        }

        $this->info("Deactivated {$count} exited employees.");
        return self::SUCCESS;
    }
}
