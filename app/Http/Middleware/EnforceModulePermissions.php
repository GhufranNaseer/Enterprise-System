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
        'employees.import-template' => ['add_employees'],
        'employees.import' => ['add_employees'],
        'employees.invite' => ['add_employees'],
        'employees.store' => ['add_employees'],
        'employees.update' => ['edit_employees'],
        'employees.skills.sync' => ['edit_employees'],
        'employees.passports.store' => ['edit_employees'],
        'employees.passports.destroy' => ['edit_employees'],
        'employees.visas.store' => ['edit_employees'],
        'employees.visas.destroy' => ['edit_employees'],
        'appreciations.index' => ['view_appreciation'],
        'appreciations.store' => ['add_appreciation'],
        'appreciations.destroy' => ['delete_appreciation'],
        'awards.store' => ['add_appreciation'],
        'awards.destroy' => ['delete_appreciation'],
        'employees.destroy' => ['delete_employees'],
        'employees.update-role' => ['change_employee_role'],
        'employees.permissions' => ['manage_role_permission_setting'],
        'employees.permissions.update' => ['manage_role_permission_setting'],
        'employees.permissions.reset' => ['manage_role_permission_setting'],
        'employees.documents.store' => ['add_documents'],
        'employees.documents.update' => ['edit_documents'],
        'employees.documents.download' => ['view_documents'],
        'employees.documents.destroy' => ['delete_documents'],
        // Contacts controller allows employee self-service OR manage_emergency_contact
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
        'attendance.qr-clock-in' => ['view_attendance', 'add_attendance'],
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

        // Shifts & Shift Roster
        'shifts.index' => ['view_shift_roster', 'manage_employee_shifts'],
        'shifts.store' => ['manage_employee_shifts'],
        'shifts.update' => ['manage_employee_shifts'],
        'shifts.set-default' => ['manage_employee_shifts'],
        'shifts.destroy' => ['manage_employee_shifts'],
        'shifts.roster.assign' => ['manage_employee_shifts'],
        'shifts.roster.bulk' => ['manage_employee_shifts'],
        'shifts.roster.destroy' => ['manage_employee_shifts'],

        // Holidays
        'holidays.index' => ['view_holiday'],
        'holidays.store' => ['add_holiday'],
        'holidays.mark-defaults' => ['add_holiday'],
        'holidays.update' => ['edit_holiday'],
        'holidays.destroy' => ['delete_holiday'],

        // Notice Board
        'notices.index' => ['view_notice'],
        'notices.store' => ['add_notice'],
        'notices.update' => ['edit_notice'],
        'notices.mark-read' => ['view_notice'],
        'notices.destroy' => ['delete_notice'],

        // Biometric (Exact 12 permissions)
        'biometric.index' => [
            'view_biometric_dashboard',
            'view_biometric_devices',
            'view_biometric_mappings',
            'view_biometric_logs',
            'view_biometric_history',
            'view_biometric_commands',
            'view_biometric_reports',
        ],
        'biometric.devices.store' => ['manage_biometric_devices'],
        'biometric.devices.update' => ['manage_biometric_devices'],
        'biometric.devices.destroy' => ['manage_biometric_devices'],
        'biometric.devices.test-connection' => ['manage_biometric_devices'],
        'biometric.devices.sync' => ['manage_biometric_devices'],
        'biometric.mappings.store' => ['manage_biometric_mappings'],
        'biometric.mappings.destroy' => ['manage_biometric_mappings'],
        'biometric.logs.reprocess-all' => ['reprocess_biometric_logs'],
        'biometric.logs.reprocess' => ['reprocess_biometric_logs'],
        'biometric.history.purge-empty' => ['view_biometric_history'],
        'biometric.commands.retry' => ['manage_biometric_commands'],
        'biometric.commands.cancel' => ['manage_biometric_commands'],
        'biometric.reports.export' => ['export_biometric_reports', 'view_biometric_reports'],

        // Tickets
        'tickets.index' => ['view_tickets', 'view_ticket_dashboard'],
        'tickets.reports' => ['view_task_ticket_report'],
        'tickets.export' => ['view_tickets'],
        'tickets.tags.add' => ['edit_tickets', 'manage_ticket_tags'],
        'tickets.tags.remove' => ['edit_tickets', 'manage_ticket_tags'],
        'tickets.show' => ['view_tickets'],
        'tickets.store' => ['add_tickets'],
        'tickets.update-meta' => ['edit_tickets'],
        'tickets.destroy' => ['delete_tickets'],
        'tickets.quick-action' => ['edit_tickets', 'delete_tickets'],
        'tickets.reminder' => ['send_ticket_reminder'],
        'tickets.replies.store' => ['view_tickets', 'edit_tickets'],
        'tickets.replies.destroy' => ['delete_tickets'],
        'tickets.files.download' => ['view_tickets'],
        'tickets.settings' => ['manage_ticket_setting'],
        'tickets.settings.general.update' => ['manage_ticket_setting'],
        'tickets.settings.types.store' => ['manage_ticket_setting', 'manage_ticket_type'],
        'tickets.settings.types.update' => ['manage_ticket_setting', 'manage_ticket_type'],
        'tickets.settings.types.destroy' => ['manage_ticket_setting', 'manage_ticket_type'],
        'tickets.settings.channels.store' => ['manage_ticket_setting', 'manage_ticket_channel'],
        'tickets.settings.channels.update' => ['manage_ticket_setting', 'manage_ticket_channel'],
        'tickets.settings.channels.destroy' => ['manage_ticket_setting', 'manage_ticket_channel'],
        'tickets.settings.groups.store' => ['manage_ticket_setting', 'manage_ticket_groups'],
        'tickets.settings.groups.update' => ['manage_ticket_setting', 'manage_ticket_groups'],
        'tickets.settings.groups.destroy' => ['manage_ticket_setting', 'manage_ticket_groups'],
        'tickets.settings.agents.store' => ['manage_ticket_setting', 'manage_ticket_agent'],
        'tickets.settings.agents.toggle' => ['manage_ticket_setting', 'manage_ticket_agent'],
        'tickets.settings.agents.destroy' => ['manage_ticket_setting', 'manage_ticket_agent'],
        'tickets.settings.templates.store' => ['manage_ticket_setting'],
        'tickets.settings.templates.update' => ['manage_ticket_setting'],
        'tickets.settings.templates.destroy' => ['manage_ticket_setting'],
        'tickets.settings.email.update' => ['manage_ticket_setting'],
        'tickets.settings.custom-forms.toggle' => ['manage_ticket_setting'],
        'tickets.settings.custom-forms.sort' => ['manage_ticket_setting'],

        // Gate Pass
        'gatepass.index' => ['view_gate_pass'],
        'gatepass.store' => ['add_gate_pass'],
        'gatepass.show' => ['view_gate_pass'],
        'gatepass.print' => ['view_gate_pass'],
        'gatepass.destroy' => ['delete_gate_pass'],
        'gatepass.approve' => ['approve_gate_pass'],
        'gatepass.authorize' => ['authorize_gate_pass'],
        'gatepass.verify' => ['verify_gate_pass'],
        'gatepass.reject' => ['approve_gate_pass', 'authorize_gate_pass', 'verify_gate_pass'],
        'gatepass.return' => ['verify_gate_pass', 'edit_gate_pass'],
        'gatepass.reports' => ['view_gate_pass_reports'],
        'gatepass.reports.export' => ['view_gate_pass_reports'],

        // HR & System Reports
        'reports.index' => ['view_attendance_report', 'view_leave_report'],
        'reports.attendance.export' => ['view_attendance_report'],
        'reports.attendance.breakdown' => ['view_attendance_report'],
        'reports.leaves.export' => ['view_leave_report'],
        'reports.leaves.breakdown' => ['view_leave_report'],

        // Settings & Roles
        'settings.index' => ['manage_attendance_setting', 'manage_leave_setting', 'manage_company_setting'],
        'settings.attendance.update' => ['manage_attendance_setting'],
        'settings.leaves.update' => ['manage_leave_setting'],
        'settings.leave-types.store' => ['manage_leave_setting'],
        'settings.leave-types.update' => ['manage_leave_setting'],
        'settings.leave-types.sync-quotas' => ['manage_leave_setting'],
        'settings.leave-types.destroy' => ['manage_leave_setting'],
        'settings.business-addresses.store' => ['manage_company_setting', 'manage_attendance_setting'],
        'settings.business-addresses.update' => ['manage_company_setting', 'manage_attendance_setting'],
        'settings.business-addresses.default' => ['manage_company_setting', 'manage_attendance_setting'],
        'settings.business-addresses.destroy' => ['manage_company_setting', 'manage_attendance_setting'],
        'settings.company.update' => ['manage_company_setting'],
        'settings.modules.update' => ['manage_company_setting'],
        'settings.modules.toggle' => ['manage_company_setting'],
        'settings.smtp.update' => ['manage_company_setting'],
        'settings.smtp.test' => ['manage_company_setting'],
        'settings.notifications.update' => ['manage_company_setting'],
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
