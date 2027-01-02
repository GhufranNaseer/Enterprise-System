<?php

use App\Modules\HR\Attendance\Http\Controllers\AttendanceBulkClockController;
use App\Modules\HR\Attendance\Http\Controllers\AttendanceController;
use App\Modules\HR\Attendance\Http\Controllers\AttendanceImportExportController;
use App\Modules\HR\Attendance\Http\Controllers\BiometricWebhookController;
use Illuminate\Support\Facades\Route;

Route::prefix('attendance')->name('attendance.')->group(function () {
    Route::get('/', [AttendanceController::class, 'index'])->name('index');
    Route::get('/export', [AttendanceImportExportController::class, 'export'])->name('export');
    Route::get('/import-template', [AttendanceImportExportController::class, 'importTemplate'])->name('import-template');
    Route::post('/import', [AttendanceImportExportController::class, 'importStore'])->name('import');
    Route::get('/show-day', [AttendanceController::class, 'showDay'])->name('show-day');
    Route::post('/clock-in', [AttendanceBulkClockController::class, 'selfClockIn'])->name('clock-in');
    Route::get('/qr-clock-in', [AttendanceBulkClockController::class, 'qrClockIn'])->name('qr-clock-in');
    Route::post('/clock-out', [AttendanceBulkClockController::class, 'selfClockOut'])->name('clock-out');
    Route::post('/biometric/punch', [BiometricWebhookController::class, 'punch'])->name('biometric.punch');
    Route::post('/', [AttendanceController::class, 'store'])->name('store');
    Route::post('/bulk-mark', [AttendanceBulkClockController::class, 'bulkMark'])->name('bulk-mark');
    Route::put('/{attendance}', [AttendanceController::class, 'update'])->name('update');
    Route::delete('/{attendance}', [AttendanceController::class, 'destroy'])->name('destroy');
});
