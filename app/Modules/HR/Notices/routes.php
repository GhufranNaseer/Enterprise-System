<?php

use App\Modules\HR\Notices\Http\Controllers\NoticeController;
use Illuminate\Support\Facades\Route;

Route::prefix('notices')->name('notices.')->group(function () {
    Route::get('/', [NoticeController::class, 'index'])->name('index');
    Route::post('/', [NoticeController::class, 'store'])->name('store');
    Route::put('/{notice}', [NoticeController::class, 'update'])->whereNumber('notice')->name('update');
    Route::post('/{notice}/read', [NoticeController::class, 'markRead'])->whereNumber('notice')->name('mark-read');
    Route::delete('/{notice}', [NoticeController::class, 'destroy'])->whereNumber('notice')->name('destroy');
});
