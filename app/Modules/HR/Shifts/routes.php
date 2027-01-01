<?php

use App\Modules\HR\Shifts\Http\Controllers\ShiftController;
use App\Modules\HR\Shifts\Http\Controllers\ShiftRosterController;
use Illuminate\Support\Facades\Route;

Route::prefix('shifts')->name('shifts.')->group(function () {
    Route::get('/', [ShiftController::class, 'index'])->name('index');
    Route::post('/', [ShiftController::class, 'store'])->name('store');
    Route::put('/{shift}', [ShiftController::class, 'update'])->whereNumber('shift')->name('update');
    Route::post('/{shift}/default', [ShiftController::class, 'setDefault'])->whereNumber('shift')->name('set-default');
    Route::delete('/{shift}', [ShiftController::class, 'destroy'])->whereNumber('shift')->name('destroy');

    Route::post('/roster', [ShiftRosterController::class, 'assign'])->name('roster.assign');
    Route::post('/roster/bulk', [ShiftRosterController::class, 'bulkAssign'])->name('roster.bulk');
    Route::delete('/roster/{schedule}', [ShiftRosterController::class, 'destroy'])->whereNumber('schedule')->name('roster.destroy');
});
