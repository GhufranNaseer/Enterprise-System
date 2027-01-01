<?php

use App\Modules\HR\Leaves\Http\Controllers\LeaveAttachmentExportController;
use App\Modules\HR\Leaves\Http\Controllers\LeaveController;
use App\Modules\HR\Leaves\Http\Controllers\LeaveDecisionController;
use Illuminate\Support\Facades\Route;

Route::prefix('leaves')->name('leaves.')->group(function () {
    Route::get('/', [LeaveController::class, 'index'])->name('index');
    Route::get('/export', [LeaveAttachmentExportController::class, 'export'])->name('export');
    Route::get('/quotas/{userId}', [LeaveController::class, 'quotas'])->name('quotas');
    Route::get('/related/{groupToken}', [LeaveController::class, 'related'])->name('related');
    Route::get('/attachments/{attachment}/download', [LeaveAttachmentExportController::class, 'downloadAttachment'])->name('attachments.download');
    Route::delete('/{leave}/attachments/{attachment}', [LeaveAttachmentExportController::class, 'destroyAttachment'])->name('attachments.destroy');
    Route::post('/', [LeaveController::class, 'store'])->name('store');
    Route::post('/bulk-action', [LeaveDecisionController::class, 'bulkAction'])->name('bulk-action');
    Route::put('/{leave}', [LeaveController::class, 'update'])->name('update');
    Route::post('/{leave}/pre-approve', [LeaveDecisionController::class, 'preApprove'])->name('pre-approve');
    Route::post('/{leave}/approve', [LeaveDecisionController::class, 'approve'])->name('approve');
    Route::post('/{leave}/reject', [LeaveDecisionController::class, 'reject'])->name('reject');
    Route::delete('/{leave}', [LeaveController::class, 'destroy'])->name('destroy');
});
