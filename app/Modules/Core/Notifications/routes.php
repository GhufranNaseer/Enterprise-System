<?php

use App\Modules\Core\Notifications\Http\Controllers\NotificationController;
use Illuminate\Support\Facades\Route;

Route::prefix('notifications')->name('notifications.')->group(function () {
    Route::post('/{id}/read', [NotificationController::class, 'markRead'])->name('mark-read');
    Route::post('/read-all', [NotificationController::class, 'markAllRead'])->name('mark-all-read');
});
