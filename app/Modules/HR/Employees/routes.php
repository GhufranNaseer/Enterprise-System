<?php

use App\Modules\HR\Employees\Http\Controllers\DepartmentController;
use App\Modules\HR\Employees\Http\Controllers\DesignationController;
use App\Modules\HR\Employees\Http\Controllers\EmployeeContactController;
use App\Modules\HR\Employees\Http\Controllers\EmployeeController;
use App\Modules\HR\Employees\Http\Controllers\EmployeeDocumentController;
use App\Modules\HR\Employees\Http\Controllers\EmployeeImportExportController;
use App\Modules\HR\Employees\Http\Controllers\EmployeePermissionController;
use App\Modules\HR\Employees\Http\Controllers\EmployeeQuotaController;
use Illuminate\Support\Facades\Route;

Route::prefix('employees')->name('employees.')->group(function () {
    Route::get('/', [EmployeeController::class, 'index'])->name('index');
    Route::get('/export', [EmployeeImportExportController::class, 'export'])->name('export');
    Route::get('/import-template', [EmployeeImportExportController::class, 'template'])->name('import-template');
    Route::post('/import', [EmployeeImportExportController::class, 'import'])->name('import');
    Route::post('/invite', [EmployeeController::class, 'invite'])->name('invite');
    Route::post('/', [EmployeeController::class, 'store'])->name('store');
    Route::get('/{employee}', [EmployeeController::class, 'show'])->whereNumber('employee')->name('show');
    Route::put('/{employee}', [EmployeeController::class, 'update'])->whereNumber('employee')->name('update');
    Route::delete('/{employee}', [EmployeeController::class, 'destroy'])->whereNumber('employee')->name('destroy');
    Route::get('/{employee}/profile', [EmployeeController::class, 'profileDetails'])->name('profile');

    // Role & Permissions
    Route::patch('/{employee}/role', [EmployeePermissionController::class, 'updateRole'])->name('update-role');
    Route::get('/{employee}/permissions', [EmployeePermissionController::class, 'index'])->name('permissions');
    Route::post('/{employee}/permissions', [EmployeePermissionController::class, 'update'])->name('permissions.update');
    Route::post('/{employee}/permissions/reset', [EmployeePermissionController::class, 'reset'])->name('permissions.reset');

    // Leave Quotas
    Route::put('/{employee}/quotas/{quota}', [EmployeeQuotaController::class, 'update'])->name('quotas.update');
    Route::put('/{employee}/leave-quotas/{leaveType}', [EmployeeQuotaController::class, 'updateByType'])->name('leave-quotas.update');
    Route::post('/{employee}/leave-quotas/reset', [EmployeeQuotaController::class, 'reset'])->name('leave-quotas.reset');

    // Documents
    Route::post('/{employee}/documents', [EmployeeDocumentController::class, 'store'])->name('documents.store');
    Route::put('/{employee}/documents/{document}', [EmployeeDocumentController::class, 'update'])->name('documents.update');
    Route::get('/{employee}/documents/{document}/download', [EmployeeDocumentController::class, 'download'])->name('documents.download');
    Route::delete('/{employee}/documents/{document}', [EmployeeDocumentController::class, 'destroy'])->name('documents.destroy');

    // Emergency Contacts
    Route::post('/{employee}/contacts', [EmployeeContactController::class, 'store'])->name('contacts.store');
    Route::put('/{employee}/contacts/{contact}', [EmployeeContactController::class, 'update'])->name('contacts.update');
    Route::delete('/{employee}/contacts/{contact}', [EmployeeContactController::class, 'destroy'])->name('contacts.destroy');

    // Skills & Immigration (Passport / Visa)
    Route::post('/{employee}/skills', [EmployeeController::class, 'syncSkills'])->name('skills.sync');
    Route::post('/{employee}/passports', [EmployeeController::class, 'storePassport'])->name('passports.store');
    Route::delete('/{employee}/passports/{passportId}', [EmployeeController::class, 'destroyPassport'])->name('passports.destroy');
    Route::post('/{employee}/visas', [EmployeeController::class, 'storeVisa'])->name('visas.store');
    Route::delete('/{employee}/visas/{visaId}', [EmployeeController::class, 'destroyVisa'])->name('visas.destroy');
});

Route::prefix('departments')->name('departments.')->group(function () {
    Route::get('/', [DepartmentController::class, 'index'])->name('index');
    Route::post('/', [DepartmentController::class, 'store'])->name('store');
    Route::put('/{department}', [DepartmentController::class, 'update'])->name('update');
    Route::delete('/{department}', [DepartmentController::class, 'destroy'])->name('destroy');
});

Route::prefix('designations')->name('designations.')->group(function () {
    Route::get('/', [DesignationController::class, 'index'])->name('index');
    Route::post('/', [DesignationController::class, 'store'])->name('store');
    Route::put('/{designation}', [DesignationController::class, 'update'])->name('update');
    Route::delete('/{designation}', [DesignationController::class, 'destroy'])->name('destroy');
});
