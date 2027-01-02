<?php

use App\Modules\Operations\GatePass\Http\Controllers\GatePassApprovalController;
use App\Modules\Operations\GatePass\Http\Controllers\GatePassController;
use App\Modules\Operations\GatePass\Http\Controllers\GatePassReportController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/gate-pass', [GatePassController::class, 'index'])->name('gatepass.index');
    Route::post('/gate-pass', [GatePassController::class, 'store'])->name('gatepass.store');
    Route::get('/gate-pass/reports', [GatePassReportController::class, 'index'])->name('gatepass.reports');
    Route::get('/gate-pass/reports/export', [GatePassReportController::class, 'export'])->name('gatepass.reports.export');
    Route::get('/gate-pass/{id}', [GatePassController::class, 'show'])->name('gatepass.show');
    Route::get('/gate-pass/{id}/print', [GatePassController::class, 'print'])->name('gatepass.print');
    Route::delete('/gate-pass/{id}', [GatePassController::class, 'destroy'])->name('gatepass.destroy');

    Route::post('/gate-pass/{id}/approve', [GatePassApprovalController::class, 'approve'])->name('gatepass.approve');
    Route::post('/gate-pass/{id}/authorize', [GatePassApprovalController::class, 'authorizePass'])->name('gatepass.authorize');
    Route::post('/gate-pass/{id}/verify', [GatePassApprovalController::class, 'verify'])->name('gatepass.verify');
    Route::post('/gate-pass/{id}/reject', [GatePassApprovalController::class, 'reject'])->name('gatepass.reject');
    Route::post('/gate-pass/{id}/return', [GatePassApprovalController::class, 'recordReturn'])->name('gatepass.return');
});
