<?php

use App\Modules\HR\Appreciations\Http\Controllers\AppreciationController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/appreciations', [AppreciationController::class, 'index'])->name('appreciations.index');
    Route::post('/appreciations', [AppreciationController::class, 'store'])->name('appreciations.store');
    Route::delete('/appreciations/{id}', [AppreciationController::class, 'destroy'])->name('appreciations.destroy');
    Route::post('/awards', [AppreciationController::class, 'storeAward'])->name('awards.store');
    Route::delete('/awards/{id}', [AppreciationController::class, 'destroyAward'])->name('awards.destroy');
});
