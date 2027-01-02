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

    // HR Domain — Modular Route Definitions (AGENTS.md Section 3.1)
    require base_path('app/Modules/HR/Employees/routes.php');
    require base_path('app/Modules/HR/Attendance/routes.php');
    require base_path('app/Modules/HR/Leaves/routes.php');
    require base_path('app/Modules/HR/Shifts/routes.php');
    require base_path('app/Modules/HR/Holidays/routes.php');
    require base_path('app/Modules/HR/Notices/routes.php');
    require base_path('app/Modules/HR/Biometric/routes.php');
    require base_path('app/Modules/HR/Reports/routes.php');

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

    // System Components & Core Settings
    Route::get('/components', fn () => Inertia::render('System/Components/Index'))->name('components.index');
    require base_path('app/Modules/Core/Settings/routes.php');
    require base_path('app/Modules/Core/Notifications/routes.php');

    Route::prefix('roles-permissions')->name('roles.')->group(function () {
        Route::get('/', [RoleController::class, 'index'])->name('index');
        Route::post('/', [RoleController::class, 'store'])->name('store');
        Route::put('/{role}/permissions', [RoleController::class, 'syncPermissions'])->name('permissions.sync');
        Route::post('/{role}/reset', [RoleController::class, 'resetPermissions'])->name('permissions.reset');
        Route::delete('/{role}', [RoleController::class, 'destroy'])->name('destroy');
    });
});

require app_path('Modules/Operations/Tickets/routes.php');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::redirect('/attendance-settings', '/settings?tab=attendance');
    Route::redirect('/leave-settings', '/settings?tab=leaves');
    Route::post('/settings/attendance/default-shift', function (\Illuminate\Http\Request $request) {
        $data = $request->validate(['default_shift_id' => ['required', 'integer', 'exists:shifts,id']]);
        $setting = \App\Modules\HR\Attendance\Models\AttendanceSetting::first();
        if ($setting) {
            $setting->update(['default_shift_id' => $data['default_shift_id']]);
        }
        return back()->with('success', 'Default employee shift updated.');
    })->name('settings.attendance.default-shift');
    Route::post('/settings/leave-quotas/sync', function () {
        $users = \App\Models\User::where('status', 'active')->where('is_employee', true)->pluck('id');
        $leaveTypes = \App\Modules\HR\Leaves\Models\LeaveType::all(['id', 'no_of_leaves']);
        $created = 0;
        foreach ($users as $userId) {
            foreach ($leaveTypes as $lt) {
                $quota = \App\Modules\HR\Leaves\Models\EmployeeLeaveQuota::firstOrCreate(
                    ['user_id' => $userId, 'leave_type_id' => $lt->id],
                    ['no_of_leaves' => (float) ($lt->no_of_leaves ?? 0), 'leaves_used' => 0, 'leaves_remaining' => (float) ($lt->no_of_leaves ?? 0)]
                );
                if ($quota->wasRecentlyCreated) {
                    $created++;
                }
            }
        }
        return back()->with('success', "Leave quotas synced ({$created} new quota records created).");
    })->name('settings.leave-quotas.sync');
});
require app_path('Modules/Operations/GatePass/routes.php');
require app_path('Modules/HR/Appreciations/routes.php');
