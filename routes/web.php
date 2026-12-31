<?php

use App\Modules\Core\Http\Controllers\AuthController;
use App\Modules\Core\Http\Controllers\DashboardController;
use App\Modules\Core\Http\Controllers\RoleController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Authentication Routes
|--------------------------------------------------------------------------
*/
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.attempt');
});
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');

/*
|--------------------------------------------------------------------------
| Protected ERP Routes
|--------------------------------------------------------------------------
*/
Route::middleware('auth')->group(function () {

Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard.index');

// CRM
Route::get('/leads', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'leads']))->name('leads.index');
Route::get('/clients', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'clients']))->name('clients.index');

// HR — Live Data-Backed MVP
Route::prefix('employees')->name('employees.')->group(function () {
    Route::get('/', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'index'])->name('index');
    Route::get('/export', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'export'])->name('export');
    Route::post('/', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'store'])->name('store');
    Route::get('/{employee}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'show'])->whereNumber('employee')->name('show');
    Route::put('/{employee}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'update'])->name('update');
    Route::patch('/{employee}/role', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'updateRole'])->name('update-role');
    Route::get('/{employee}/permissions', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'permissions'])->name('permissions');
    Route::post('/{employee}/permissions', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'updatePermissions'])->name('permissions.update');
    Route::post('/{employee}/permissions/reset', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'resetPermissions'])->name('permissions.reset');
    Route::get('/{employee}/profile', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'profileDetails'])->name('profile');
    Route::put('/{employee}/quotas/{quota}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'updateQuota'])->name('quotas.update');
    Route::put('/{employee}/leave-quotas/{leaveType}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'updateLeaveQuota'])->name('leave-quotas.update');
    Route::post('/{employee}/leave-quotas/reset', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'resetLeaveQuotas'])->name('leave-quotas.reset');
    Route::post('/{employee}/documents', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'storeDocument'])->name('documents.store');
    Route::delete('/{employee}/documents/{document}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'destroyDocument'])->name('documents.destroy');
    Route::post('/{employee}/contacts', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'storeContact'])->name('contacts.store');
    Route::delete('/{employee}/contacts/{contact}', [\App\Modules\HR\Employees\Http\Controllers\EmployeeController::class, 'destroyContact'])->name('contacts.destroy');
});

Route::prefix('departments')->name('departments.')->group(function () {
    Route::get('/', [\App\Modules\HR\Employees\Http\Controllers\DepartmentController::class, 'index'])->name('index');
    Route::post('/', [\App\Modules\HR\Employees\Http\Controllers\DepartmentController::class, 'store'])->name('store');
    Route::put('/{department}', [\App\Modules\HR\Employees\Http\Controllers\DepartmentController::class, 'update'])->name('update');
    Route::delete('/{department}', [\App\Modules\HR\Employees\Http\Controllers\DepartmentController::class, 'destroy'])->name('destroy');
});

Route::prefix('designations')->name('designations.')->group(function () {
    Route::get('/', [\App\Modules\HR\Employees\Http\Controllers\DesignationController::class, 'index'])->name('index');
    Route::post('/', [\App\Modules\HR\Employees\Http\Controllers\DesignationController::class, 'store'])->name('store');
    Route::put('/{designation}', [\App\Modules\HR\Employees\Http\Controllers\DesignationController::class, 'update'])->name('update');
    Route::delete('/{designation}', [\App\Modules\HR\Employees\Http\Controllers\DesignationController::class, 'destroy'])->name('destroy');
});

Route::prefix('attendance')->name('attendance.')->group(function () {
    Route::get('/', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'index'])->name('index');
    Route::get('/export', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'export'])->name('export');
    Route::get('/import-template', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'importTemplate'])->name('import-template');
    Route::post('/import', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'importStore'])->name('import');
    Route::get('/show-day', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'showDay'])->name('show-day');
    Route::post('/clock-in', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'selfClockIn'])->name('clock-in');
    Route::post('/clock-out', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'selfClockOut'])->name('clock-out');
    Route::post('/', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'store'])->name('store');
    Route::post('/bulk-mark', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'bulkMark'])->name('bulk-mark');
    Route::put('/{attendance}', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'update'])->name('update');
    Route::delete('/{attendance}', [\App\Modules\HR\Attendance\Http\Controllers\AttendanceController::class, 'destroy'])->name('destroy');
});

Route::prefix('leaves')->name('leaves.')->group(function () {
    Route::get('/', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'index'])->name('index');
    Route::get('/export', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'export'])->name('export');
    Route::get('/quotas/{userId}', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'quotas'])->name('quotas');
    Route::get('/related/{groupToken}', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'related'])->name('related');
    Route::get('/attachments/{attachment}/download', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'downloadAttachment'])->name('attachments.download');
    Route::delete('/{leave}/attachments/{attachment}', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'destroyAttachment'])->name('attachments.destroy');
    Route::post('/', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'store'])->name('store');
    Route::post('/bulk-action', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'bulkAction'])->name('bulk-action');
    Route::put('/{leave}', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'update'])->name('update');
    Route::post('/{leave}/pre-approve', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'preApprove'])->name('pre-approve');
    Route::post('/{leave}/approve', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'approve'])->name('approve');
    Route::post('/{leave}/reject', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'reject'])->name('reject');
    Route::delete('/{leave}', [\App\Modules\HR\Leaves\Http\Controllers\LeaveController::class, 'destroy'])->name('destroy');
});

Route::prefix('shifts')->name('shifts.')->group(function () {
    Route::get('/', [\App\Modules\HR\Shifts\Http\Controllers\ShiftController::class, 'index'])->name('index');
    Route::post('/', [\App\Modules\HR\Shifts\Http\Controllers\ShiftController::class, 'store'])->name('store');
});

Route::prefix('holidays')->name('holidays.')->group(function () {
    Route::get('/', [\App\Modules\HR\Holidays\Http\Controllers\HolidayController::class, 'index'])->name('index');
    Route::post('/', [\App\Modules\HR\Holidays\Http\Controllers\HolidayController::class, 'store'])->name('store');
    Route::delete('/{holiday}', [\App\Modules\HR\Holidays\Http\Controllers\HolidayController::class, 'destroy'])->name('destroy');
});

// Operations
Route::get('/work-orders', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'work-orders']))->name('work-orders.index');
Route::get('/events', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'events']))->name('events.index');

// Projects & Execution
Route::get('/projects', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'projects']))->name('projects.index');
Route::get('/tasks', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'tasks']))->name('tasks.index');
Route::get('/timesheets', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'timesheets']))->name('timesheets.index');
Route::get('/daily-reports', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'daily-reports']))->name('daily-reports.index');

// Finance & Sales
Route::get('/proposals', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'proposals']))->name('proposals.index');
Route::get('/invoices', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'invoices']))->name('invoices.index');
Route::get('/credit-notes', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'credit-notes']))->name('credit-notes.index');

// Inventory & Warehouse
Route::get('/products', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'products']))->name('products.index');
Route::get('/warehouses', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'warehouses']))->name('warehouses.index');
Route::get('/inventory', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'inventory']))->name('inventory.index');

// Procurement
Route::get('/procurement', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'procurement']))->name('procurement.index');
Route::get('/purchase-requests', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'purchase-requests']))->name('purchase-requests.index');
Route::get('/purchase-orders', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'purchase-orders']))->name('purchase-orders.index');
Route::get('/vendors', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'vendors']))->name('vendors.index');

// Analytics & Administration
Route::get('/reports', fn () => Inertia::render('Modules/ModulePage', ['moduleKey' => 'reports']))->name('reports.index');
Route::get('/components', fn () => Inertia::render('System/Components/Index'))->name('components.index');

Route::prefix('settings')->name('settings.')->group(function () {
    Route::get('/', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'index'])->name('index');
    Route::post('/attendance', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'updateAttendance'])->name('attendance.update');
    Route::post('/leaves', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'updateLeaves'])->name('leaves.update');
    Route::post('/leave-types', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'storeLeaveType'])->name('leave-types.store');
    Route::post('/leave-types/sync-quotas', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'syncLeaveQuotas'])->name('leave-types.sync-quotas');
    Route::put('/leave-types/{leaveType}', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'updateLeaveType'])->name('leave-types.update');
    Route::delete('/leave-types/{leaveType}', [\App\Modules\Core\Http\Controllers\SettingsController::class, 'destroyLeaveType'])->name('leave-types.destroy');
});

Route::prefix('roles-permissions')->name('roles.')->group(function () {
    Route::get('/', [RoleController::class, 'index'])->name('index');
    Route::post('/', [RoleController::class, 'store'])->name('store');
    Route::put('/{role}/permissions', [RoleController::class, 'syncPermissions'])->name('permissions.sync');
    Route::post('/{role}/reset', [RoleController::class, 'resetPermissions'])->name('permissions.reset');
    Route::delete('/{role}', [RoleController::class, 'destroy'])->name('destroy');
});

}); // end auth middleware group
