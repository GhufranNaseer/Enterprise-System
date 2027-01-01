<?php

use App\Modules\HR\Reports\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

Route::prefix('reports')->name('reports.')->group(function () {
    Route::get('/', [ReportController::class, 'index'])->name('index');
    Route::get('/attendance/export', [ReportController::class, 'exportAttendance'])->name('attendance.export');
    Route::get('/attendance/{user}', [ReportController::class, 'employeeAttendanceBreakdown'])->whereNumber('user')->name('attendance.breakdown');
    Route::get('/leaves/export', [ReportController::class, 'exportLeaves'])->name('leaves.export');
    Route::get('/leaves/{user}', [ReportController::class, 'employeeLeaveBreakdown'])->whereNumber('user')->name('leaves.breakdown');
});
