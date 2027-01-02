<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('hr:auto-clock-in')->dailyAt('09:05')->timezone('Asia/Karachi');
Schedule::command('hr:send-attendance-reminder')->everyFifteenMinutes()->timezone('Asia/Karachi');
Schedule::command('hr:deactivate-exited-employees')->dailyAt('00:10')->timezone('Asia/Karachi');
Schedule::command('hr:send-monthly-attendance-report')->monthlyOn(1, '08:00')->timezone('Asia/Karachi');

Schedule::command('biometric:retry-failed-logs')->everyFifteenMinutes()->withoutOverlapping();
Schedule::command('biometric:reconcile-attendance')->dailyAt('23:55')->withoutOverlapping();
Schedule::command('biometric:check-health')->everyTenMinutes()->withoutOverlapping();
Schedule::command('tickets:sync-imap')->everyFiveMinutes()->withoutOverlapping();
