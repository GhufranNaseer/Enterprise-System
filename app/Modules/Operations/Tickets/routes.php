<?php

use App\Modules\Operations\Tickets\Http\Controllers\TaskTicketReportController;
use App\Modules\Operations\Tickets\Http\Controllers\TicketController;
use App\Modules\Operations\Tickets\Http\Controllers\TicketFileController;
use App\Modules\Operations\Tickets\Http\Controllers\TicketReplyController;
use App\Modules\Operations\Tickets\Http\Controllers\TicketSettingController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/tickets', [TicketController::class, 'index'])->name('tickets.index');
    Route::get('/tickets/reports', [TaskTicketReportController::class, 'index'])->name('tickets.reports');
    Route::get('/tickets/export', [TicketController::class, 'export'])->name('tickets.export');
    Route::post('/tickets', [TicketController::class, 'store'])->name('tickets.store');
    Route::post('/tickets/quick-action', [TicketController::class, 'applyQuickAction'])->name('tickets.quick-action');
    Route::get('/tickets/settings', [TicketSettingController::class, 'index'])->name('tickets.settings');
    Route::post('/tickets/settings/general', [TicketSettingController::class, 'updateGeneral'])->name('tickets.settings.general.update');

    Route::post('/tickets/settings/types', [TicketSettingController::class, 'storeType'])->name('tickets.settings.types.store');
    Route::put('/tickets/settings/types/{id}', [TicketSettingController::class, 'updateType'])->name('tickets.settings.types.update');
    Route::delete('/tickets/settings/types/{id}', [TicketSettingController::class, 'destroyType'])->name('tickets.settings.types.destroy');
    Route::post('/tickets/settings/channels', [TicketSettingController::class, 'storeChannel'])->name('tickets.settings.channels.store');
    Route::put('/tickets/settings/channels/{id}', [TicketSettingController::class, 'updateChannel'])->name('tickets.settings.channels.update');
    Route::delete('/tickets/settings/channels/{id}', [TicketSettingController::class, 'destroyChannel'])->name('tickets.settings.channels.destroy');
    Route::post('/tickets/settings/groups', [TicketSettingController::class, 'storeGroup'])->name('tickets.settings.groups.store');
    Route::put('/tickets/settings/groups/{id}', [TicketSettingController::class, 'updateGroup'])->name('tickets.settings.groups.update');
    Route::delete('/tickets/settings/groups/{id}', [TicketSettingController::class, 'destroyGroup'])->name('tickets.settings.groups.destroy');
    Route::post('/tickets/settings/agents', [TicketSettingController::class, 'storeAgent'])->name('tickets.settings.agents.store');
    Route::post('/tickets/settings/agents/{id}/toggle', [TicketSettingController::class, 'toggleAgentStatus'])->name('tickets.settings.agents.toggle');
    Route::delete('/tickets/settings/agents/{id}', [TicketSettingController::class, 'destroyAgent'])->name('tickets.settings.agents.destroy');
    Route::post('/tickets/settings/templates', [TicketSettingController::class, 'storeTemplate'])->name('tickets.settings.templates.store');
    Route::put('/tickets/settings/templates/{id}', [TicketSettingController::class, 'updateTemplate'])->name('tickets.settings.templates.update');
    Route::delete('/tickets/settings/templates/{id}', [TicketSettingController::class, 'destroyTemplate'])->name('tickets.settings.templates.destroy');
    Route::post('/tickets/settings/email', [TicketSettingController::class, 'updateEmailSetting'])->name('tickets.settings.email.update');
    Route::post('/tickets/settings/custom-forms/{id}/toggle', [TicketSettingController::class, 'toggleCustomForm'])->name('tickets.settings.custom-forms.toggle');
    Route::post('/tickets/settings/custom-forms/sort', [TicketSettingController::class, 'sortCustomForms'])->name('tickets.settings.custom-forms.sort');

    Route::get('/tickets/{id}', [TicketController::class, 'show'])->name('tickets.show');
    Route::post('/tickets/{id}/update-meta', [TicketController::class, 'updateOtherData'])->name('tickets.update-meta');
    Route::delete('/tickets/{id}', [TicketController::class, 'destroy'])->name('tickets.destroy');
    Route::post('/tickets/{id}/reminder', [TicketController::class, 'reminder'])->name('tickets.reminder');
    Route::post('/tickets/{id}/tags', [TicketController::class, 'addTag'])->name('tickets.tags.add');
    Route::delete('/tickets/{id}/tags/{tagId}', [TicketController::class, 'removeTag'])->name('tickets.tags.remove');

    Route::post('/tickets/{ticketId}/replies', [TicketReplyController::class, 'store'])->name('tickets.replies.store');
    Route::delete('/tickets/replies/{id}', [TicketReplyController::class, 'destroy'])->name('tickets.replies.destroy');
    Route::get('/tickets/files/{id}/download', [TicketFileController::class, 'download'])->name('tickets.files.download');
});

Route::get('/ticket-form', [TicketController::class, 'publicForm'])->name('tickets.public-form');
Route::post('/ticket-form', [TicketController::class, 'storePublicForm'])->name('tickets.public-form.store');
