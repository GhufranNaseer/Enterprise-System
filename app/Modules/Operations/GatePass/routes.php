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
    Route::put('/gate-pass/{id}', [GatePassController::class, 'update'])->name('gatepass.update');
    Route::post('/gate-pass/{id}/attachments', [GatePassController::class, 'uploadAttachment'])->name('gatepass.attachments.store');
    Route::get('/gate-pass/attachments/{attachment}/download', [GatePassController::class, 'downloadAttachment'])->name('gatepass.attachments.download');
    Route::get('/gate-pass/{id}/print', [GatePassController::class, 'print'])->name('gatepass.print');
    Route::delete('/gate-pass/{id}', [GatePassController::class, 'destroy'])->name('gatepass.destroy');

    Route::post('/gate-pass/{id}/approve', [GatePassApprovalController::class, 'approve'])->name('gatepass.approve');
    Route::post('/gate-pass/{id}/authorize', [GatePassApprovalController::class, 'authorizePass'])->name('gatepass.authorize');
    Route::post('/gate-pass/{id}/verify', [GatePassApprovalController::class, 'verify'])->name('gatepass.verify');
    Route::post('/gate-pass/{id}/reject', [GatePassApprovalController::class, 'reject'])->name('gatepass.reject');
    Route::post('/gate-pass/{id}/resubmit', [GatePassApprovalController::class, 'resubmit'])->name('gatepass.resubmit');
    Route::post('/gate-pass/{id}/cancel', [GatePassApprovalController::class, 'cancel'])->name('gatepass.cancel');
    Route::post('/gate-pass/{id}/return', [GatePassApprovalController::class, 'recordReturn'])->name('gatepass.return');
});
