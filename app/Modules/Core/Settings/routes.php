<?php

use App\Modules\Core\Settings\Http\Controllers\LeaveSettingController;
use App\Modules\Core\Settings\Http\Controllers\SettingsPageController;
use Illuminate\Support\Facades\Route;

Route::prefix('settings')->name('settings.')->group(function () {
    Route::get('/', [SettingsPageController::class, 'index'])->name('index');
    Route::post('/attendance', [SettingsPageController::class, 'updateAttendance'])->name('attendance.update');
    Route::post('/leaves', [LeaveSettingController::class, 'updateGeneral'])->name('leaves.update');
    Route::post('/leave-types', [LeaveSettingController::class, 'storeType'])->name('leave-types.store');
    Route::post('/leave-types/sync-quotas', [LeaveSettingController::class, 'syncQuotas'])->name('leave-types.sync-quotas');
    Route::put('/leave-types/{leaveType}', [LeaveSettingController::class, 'updateType'])->name('leave-types.update');
    Route::delete('/leave-types/{leaveType}', [LeaveSettingController::class, 'destroyType'])->name('leave-types.destroy');
});
