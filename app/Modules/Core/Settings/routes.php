<?php

use App\Modules\Core\Settings\Http\Controllers\BusinessAddressController;
use App\Modules\Core\Settings\Http\Controllers\CompanyAndSecuritySettingController;
use App\Modules\Core\Settings\Http\Controllers\LeaveSettingController;
use App\Modules\Core\Settings\Http\Controllers\SettingsPageController;
use App\Modules\Core\Settings\Http\Controllers\SmtpAndNotificationSettingController;
use Illuminate\Support\Facades\Route;

Route::prefix('settings')->name('settings.')->group(function () {
    Route::get('/', [SettingsPageController::class, 'index'])->name('index');
    Route::post('/attendance', [SettingsPageController::class, 'updateAttendance'])->name('attendance.update');
    Route::post('/leaves', [LeaveSettingController::class, 'updateGeneral'])->name('leaves.update');
    Route::post('/leave-types', [LeaveSettingController::class, 'storeType'])->name('leave-types.store');
    Route::post('/leave-types/sync-quotas', [LeaveSettingController::class, 'syncQuotas'])->name('leave-types.sync-quotas');
    Route::put('/leave-types/{leaveType}', [LeaveSettingController::class, 'updateType'])->name('leave-types.update');
    Route::delete('/leave-types/{leaveType}', [LeaveSettingController::class, 'destroyType'])->name('leave-types.destroy');

    Route::post('/business-addresses', [BusinessAddressController::class, 'store'])->name('business-addresses.store');
    Route::put('/business-addresses/{address}', [BusinessAddressController::class, 'update'])->whereNumber('address')->name('business-addresses.update');
    Route::post('/business-addresses/{address}/default', [BusinessAddressController::class, 'setDefault'])->whereNumber('address')->name('business-addresses.default');
    Route::delete('/business-addresses/{address}', [BusinessAddressController::class, 'destroy'])->whereNumber('address')->name('business-addresses.destroy');

    Route::post('/company', [CompanyAndSecuritySettingController::class, 'updateCompany'])->name('company.update');
    Route::post('/profile', [CompanyAndSecuritySettingController::class, 'updateProfile'])->name('profile.update');
    Route::post('/password', [CompanyAndSecuritySettingController::class, 'updatePassword'])->name('password.update');
    Route::post('/modules', [CompanyAndSecuritySettingController::class, 'updateModules'])->name('modules.update');
    Route::post('/modules/toggle', [CompanyAndSecuritySettingController::class, 'toggleModule'])->name('modules.toggle');

    Route::post('/smtp', [SmtpAndNotificationSettingController::class, 'updateSmtp'])->name('smtp.update');
    Route::post('/smtp/test', [SmtpAndNotificationSettingController::class, 'sendTestEmail'])->name('smtp.test');
    Route::post('/notifications', [SmtpAndNotificationSettingController::class, 'updateNotifications'])->name('notifications.update');
});
