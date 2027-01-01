<?php

use App\Modules\HR\Holidays\Http\Controllers\HolidayController;
use Illuminate\Support\Facades\Route;

Route::prefix('holidays')->name('holidays.')->group(function () {
    Route::get('/', [HolidayController::class, 'index'])->name('index');
    Route::post('/', [HolidayController::class, 'store'])->name('store');
    Route::post('/mark-defaults', [HolidayController::class, 'markDefaults'])->name('mark-defaults');
    Route::put('/{holiday}', [HolidayController::class, 'update'])->whereNumber('holiday')->name('update');
    Route::delete('/{holiday}', [HolidayController::class, 'destroy'])->whereNumber('holiday')->name('destroy');
});
