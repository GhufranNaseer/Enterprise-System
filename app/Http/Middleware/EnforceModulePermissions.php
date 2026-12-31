<?php

namespace App\Http\Middleware;

use App\Modules\Core\Models\PermissionScope;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceModulePermissions
{
    /**
     * Map route names to required permission name(s).
     * Access is granted if ANY listed permission has a scope other than 'none'
     * (fine-grained record ownership like 'owned'/'added'/'both' is enforced inside controllers).
     *
     * @var array<string, array<int, string>>
     */
    public const ROUTE_PERMISSIONS = [
        // Employees
        'employees.index' => ['view_employees'],
        'employees.show' => ['view_employees'],
        'employees.profile' => ['view_employees'],
        'employees.export' => ['view_employees'],
        'employees.store' => ['add_employees'],
        'employees.update' => ['edit_employees'],
        'employees.update-role' => ['change_employee_role'],
        'employees.permissions' => ['manage_role_permission_setting'],
        'employees.permissions.update' => ['manage_role_permission_setting'],
        'employees.permissions.reset' => ['manage_role_permission_setting'],
        'employees.documents.store' => ['add_documents'],
        'employees.documents.destroy' => ['delete_documents'],
        'employees.contacts.store' => ['manage_emergency_contact'],
        'employees.contacts.destroy' => ['manage_emergency_contact'],
        'employees.quotas.update' => ['update_leaves_quota', 'manage_leave_setting'],
        'employees.leave-quotas.update' => ['update_leaves_quota', 'manage_leave_setting'],
        'employees.leave-quotas.reset' => ['update_leaves_quota', 'manage_leave_setting'],

        // Departments
        'departments.index' => ['view_department'],
        'departments.store' => ['add_department'],
        'departments.update' => ['edit_department'],
        'departments.destroy' => ['delete_department'],

        // Designations
        'designations.index' => ['view_designation'],
        'designations.store' => ['add_designation'],
        'designations.update' => ['edit_designation'],
        'designations.destroy' => ['delete_designation'],

        // Attendance
        'attendance.index' => ['view_attendance'],
        'attendance.export' => ['view_attendance'],
        'attendance.show-day' => ['view_attendance'],
        'attendance.clock-in' => ['view_attendance', 'add_attendance'],
        'attendance.clock-out' => ['view_attendance', 'add_attendance'],
        'attendance.import-template' => ['add_attendance'],
        'attendance.import' => ['add_attendance'],
        'attendance.store' => ['add_attendance'],
        'attendance.bulk-mark' => ['add_attendance'],
        'attendance.update' => ['edit_attendance'],
        'attendance.destroy' => ['delete_attendance'],

        // Leaves
        'leaves.index' => ['view_leave'],
        'leaves.export' => ['view_leave'],
        'leaves.quotas' => ['view_leave', 'add_leave'],
        'leaves.related' => ['view_leave'],
        'leaves.attachments.download' => ['view_leave'],
        'leaves.attachments.destroy' => ['edit_leave', 'delete_leave'],
        'leaves.store' => ['add_leave'],
        'leaves.update' => ['edit_leave'],
        // Note: reporting managers can also approve/pre-approve/reject direct reports even when global approve_or_reject_leaves is 'none'; controller enforces exact manager vs global rule
        'leaves.destroy' => ['delete_leave', 'delete_approve_leaves'],
        'leaves.bulk-action' => ['approve_or_reject_leaves', 'delete_leave', 'delete_approve_leaves'],

        // Shifts & Holidays
        'shifts.index' => ['view_shift_roster', 'manage_employee_shifts'],
        'shifts.store' => ['manage_employee_shifts'],
        'holidays.index' => ['view_holiday'],
        'holidays.store' => ['add_holiday'],
        'holidays.destroy' => ['delete_holiday'],

        // Settings & Roles
        'settings.index' => ['manage_attendance_setting', 'manage_leave_setting', 'manage_company_setting'],
        'settings.attendance.update' => ['manage_attendance_setting'],
        'settings.leaves.update' => ['manage_leave_setting'],
        'settings.leave-types.store' => ['manage_leave_setting'],
        'settings.leave-types.update' => ['manage_leave_setting'],
        'settings.leave-types.sync-quotas' => ['manage_leave_setting'],
        'settings.leave-types.destroy' => ['manage_leave_setting'],
        'roles.index' => ['manage_role_permission_setting'],
        'roles.store' => ['manage_role_permission_setting'],
        'roles.permissions.sync' => ['manage_role_permission_setting'],
        'roles.permissions.reset' => ['manage_role_permission_setting'],
        'roles.destroy' => ['manage_role_permission_setting'],

        // Other ERP Modules
        'leads.index' => ['view_lead'],
        'clients.index' => ['view_clients'],
        'work-orders.index' => ['view_work_order'],
        'events.index' => ['view_events'],
        'projects.index' => ['view_projects'],
        'tasks.index' => ['view_tasks'],
        'timesheets.index' => ['view_timelogs'],
        'daily-reports.index' => ['view_daily_report'],
        'proposals.index' => ['view_estimates', 'view_lead_proposals'],
        'invoices.index' => ['view_invoices'],
        'credit-notes.index' => ['view_invoices'],
        'products.index' => ['view_product'],
        'warehouses.index' => ['view_inventory'],
        'inventory.index' => ['view_inventory'],
        'procurement.index' => ['view_purchase_request', 'view_purchase_order', 'manage_procurement_setting'],
        'purchase-requests.index' => ['view_purchase_request', 'add_purchase_request'],
        'purchase-orders.index' => ['view_purchase_order', 'add_purchase_order'],
        'vendors.index' => ['view_vendor', 'view_purchase_order'],
        'reports.index' => ['view_attendance_report', 'view_leave_report', 'view_task_report', 'view_finance_report', 'view_time_log_report'],
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (!$user) {
            return $next($request);
        }

        if (PermissionScope::isSuperAdmin($user)) {
            return $next($request);
        }

        $routeName = $request->route()?->getName();
        if (!$routeName || !isset(self::ROUTE_PERMISSIONS[$routeName])) {
            return $next($request);
        }

        $requiredAny = self::ROUTE_PERMISSIONS[$routeName];
        foreach ($requiredAny as $permName) {
            if (PermissionScope::permission($user, $permName) !== 'none') {
                return $next($request);
            }
        }

        if ($request->header('X-Inertia') && !$request->isMethod('GET')) {
            return back()->withErrors([
                'permission' => 'You do not have permission to perform this action.',
            ]);
        }

        abort(403, 'You do not have permission to perform this action.');
    }
}
