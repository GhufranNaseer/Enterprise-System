<?php

use App\Modules\HR\Biometric\Http\Controllers\BiometricController;
use Illuminate\Support\Facades\Route;

Route::prefix('biometric')->name('biometric.')->group(function () {
    Route::get('/', [BiometricController::class, 'index'])->name('index');
    Route::post('/devices', [BiometricController::class, 'storeDevice'])->name('devices.store');
    Route::put('/devices/{device}', [BiometricController::class, 'updateDevice'])->whereNumber('device')->name('devices.update');
    Route::delete('/devices/{device}', [BiometricController::class, 'destroyDevice'])->whereNumber('device')->name('devices.destroy');
    Route::post('/devices/{device}/sync', [BiometricController::class, 'syncDevice'])->whereNumber('device')->name('devices.sync');

    Route::post('/mappings', [BiometricController::class, 'storeMapping'])->name('mappings.store');
    Route::delete('/mappings/{mapping}', [BiometricController::class, 'destroyMapping'])->whereNumber('mapping')->name('mappings.destroy');
});
