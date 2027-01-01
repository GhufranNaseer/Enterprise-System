<?php

use App\Modules\HR\Biometric\Http\Controllers\BiometricController;
use App\Modules\HR\Biometric\Http\Controllers\WebhookController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/biometric', [BiometricController::class, 'index'])->name('biometric.index');
    Route::post('/biometric/devices', [BiometricController::class, 'storeDevice'])->name('biometric.devices.store');
    Route::put('/biometric/devices/{id}', [BiometricController::class, 'updateDevice'])->name('biometric.devices.update');
    Route::delete('/biometric/devices/{id}', [BiometricController::class, 'destroyDevice'])->name('biometric.devices.destroy');
    Route::post('/biometric/devices/{id}/test-connection', [BiometricController::class, 'testConnection'])->name('biometric.devices.test-connection');
    Route::post('/biometric/devices/{id}/sync', [BiometricController::class, 'syncDevice'])->name('biometric.devices.sync');

    Route::post('/biometric/mappings', [BiometricController::class, 'storeMapping'])->name('biometric.mappings.store');
    Route::delete('/biometric/mappings/{id}', [BiometricController::class, 'destroyMapping'])->name('biometric.mappings.destroy');

    Route::post('/biometric/logs/reprocess-all', [BiometricController::class, 'reprocessAll'])->name('biometric.logs.reprocess-all');
    Route::post('/biometric/logs/{id}/reprocess', [BiometricController::class, 'reprocessLog'])->name('biometric.logs.reprocess');
    Route::post('/biometric/history/purge-empty', [BiometricController::class, 'purgeEmptyHistory'])->name('biometric.history.purge-empty');
    Route::post('/biometric/commands/{id}/retry', [BiometricController::class, 'retryCommand'])->name('biometric.commands.retry');
    Route::post('/biometric/commands/{id}/cancel', [BiometricController::class, 'cancelCommand'])->name('biometric.commands.cancel');
    Route::get('/biometric/reports/export', [BiometricController::class, 'exportReports'])->name('biometric.reports.export');
});

Route::post('/api/biometric/webhook', [WebhookController::class, 'handle'])
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::class])
    ->name('api.biometric.webhook');
