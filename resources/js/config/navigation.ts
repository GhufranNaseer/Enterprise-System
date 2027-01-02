import {
    Award,
    BarChart3,
    Boxes,
    Briefcase,
    Building2,
    Calendar,
    CalendarClock,
    Fingerprint,
    Ticket,
    Megaphone,
    CalendarOff,
    CheckSquare,
    ClipboardCheck,
    ClipboardList,
    Clock,
    FileCheck2,
    FileSpreadsheet,
    FileText,
    FolderKanban,
    LayoutDashboard,
    Package,
    Receipt,
    Settings,
    ShieldCheck,
    ShoppingBag,
    ShoppingCart,
    Store,
    Target,
    Truck,
    Users,
    Warehouse,
    type LucideIcon,
} from 'lucide-react';

export interface NavItem {
    label: string;
    href: string;
    icon: LucideIcon;
    badge?: string;
    keywords?: string[];
    permission?: string | string[];
}

export interface NavGroup {
    id: string;
    label: string;
    icon: LucideIcon;
    defaultOpen?: boolean;
    items: NavItem[];
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
    {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        keywords: ['home', 'overview', 'kpi', 'analytics'],
    },
];

export const NAV_GROUPS: NavGroup[] = [
    {
        id: 'crm',
        label: 'CRM',
        icon: Target,
        defaultOpen: true,
        items: [
            { label: 'Leads', href: '/leads', icon: Target, badge: '18', permission: 'view_lead' },
            { label: 'Clients', href: '/clients', icon: Building2, permission: 'view_clients' },
        ],
    },
    {
        id: 'hr',
        label: 'Human Resources',
        icon: Users,
        defaultOpen: true,
        items: [
            { label: 'Employees', href: '/employees', icon: Users, permission: 'view_employees' },
            { label: 'Departments', href: '/departments', icon: Building2, permission: 'view_department' },
            { label: 'Designations', href: '/designations', icon: Briefcase, permission: 'view_designation' },
            { label: 'Attendance', href: '/attendance', icon: Clock, permission: 'view_attendance' },
            { label: 'Leaves', href: '/leaves', icon: CalendarOff, badge: '25', permission: 'view_leave' },
            { label: 'Shifts', href: '/shifts', icon: CalendarClock, permission: ['view_shift_roster', 'manage_employee_shifts'] },
            { label: 'Holidays', href: '/holidays', icon: Calendar, permission: 'view_holiday' },
            { label: 'Notice Board', href: '/notices', icon: Megaphone, permission: 'view_notice' },
            { label: 'Appreciations', href: '/appreciations', icon: Award, permission: 'view_appreciation', moduleKey: 'appreciations' },
            { label: 'Biometric', href: '/biometric', icon: Fingerprint, permission: ['view_biometric_dashboard', 'view_biometric_devices', 'view_biometric_mappings', 'view_biometric_logs', 'view_biometric_history', 'view_biometric_commands', 'view_biometric_reports'] },
            { label: 'Tickets', href: '/tickets', icon: Ticket, permission: ['view_tickets', 'view_ticket_dashboard'], moduleKey: 'tickets' },
            { label: 'Gate Pass', href: '/gate-pass', icon: ShieldCheck, permission: ['view_gate_pass'], moduleKey: 'gate_pass' },
        ],
    },
    {
        id: 'operations',
        label: 'Operations',
        icon: ClipboardCheck,
        defaultOpen: true,
        items: [
            { label: 'Work Orders', href: '/work-orders', icon: ClipboardList, badge: '4', permission: 'view_work_order' },
            { label: 'Events', href: '/events', icon: Calendar, permission: 'view_events' },
        ],
    },
    {
        id: 'projects',
        label: 'Projects & Work',
        icon: FolderKanban,
        defaultOpen: false,
        items: [
            { label: 'Projects', href: '/projects', icon: FolderKanban, permission: 'view_projects' },
            { label: 'Tasks', href: '/tasks', icon: CheckSquare, badge: '12', permission: 'view_tasks' },
            { label: 'Timesheets', href: '/timesheets', icon: Clock, permission: 'view_timelogs' },
            { label: 'Daily Reports', href: '/daily-reports', icon: FileSpreadsheet, permission: 'view_daily_report' },
        ],
    },
    {
        id: 'finance',
        label: 'Sales & Finance',
        icon: Receipt,
        defaultOpen: false,
        items: [
            { label: 'Proposals', href: '/proposals', icon: FileText, permission: ['view_estimates', 'view_lead_proposals'] },
            { label: 'Invoices', href: '/invoices', icon: Receipt, permission: 'view_invoices' },
            { label: 'Credit Notes', href: '/credit-notes', icon: FileCheck2, permission: 'view_invoices' },
        ],
    },
    {
        id: 'inventory',
        label: 'Inventory',
        icon: Boxes,
        defaultOpen: false,
        items: [
            { label: 'Products', href: '/products', icon: Package, permission: 'view_product' },
            { label: 'Warehouses', href: '/warehouses', icon: Warehouse, permission: 'view_inventory' },
            { label: 'Inventory', href: '/inventory', icon: Boxes, permission: 'view_inventory' },
        ],
    },
    {
        id: 'procurement',
        label: 'Procurement',
        icon: ShoppingCart,
        defaultOpen: false,
        items: [
            { label: 'Procurement', href: '/procurement', icon: Briefcase, permission: ['view_purchase_request', 'view_purchase_order', 'manage_procurement_setting'] },
            { label: 'Purchase Requests', href: '/purchase-requests', icon: ShoppingBag, permission: ['view_purchase_request', 'add_purchase_request'] },
            { label: 'Purchase Orders', href: '/purchase-orders', icon: Truck, permission: ['view_purchase_order', 'add_purchase_order'] },
            { label: 'Vendors', href: '/vendors', icon: Store, permission: ['view_vendor', 'view_purchase_order'] },
        ],
    },
    {
        id: 'system',
        label: 'System',
        icon: Settings,
        defaultOpen: false,
        items: [
            {
                label: 'Reports',
                href: '/reports',
                icon: BarChart3,
                permission: ['view_attendance_report', 'view_leave_report', 'view_task_report', 'view_finance_report', 'view_time_log_report'],
            },
            {
                label: 'Components',
                href: '/components',
                icon: Package,
                permission: 'manage_company_setting',
            },
            {
                label: 'Settings',
                href: '/settings',
                icon: Settings,
                permission: ['manage_attendance_setting', 'manage_leave_setting', 'manage_company_setting'],
            },
            {
                label: 'Roles & Permissions',
                href: '/roles-permissions',
                icon: ShieldCheck,
                permission: 'manage_role_permission_setting',
            },
        ],
    },
];

export const ALL_NAV_ITEMS: Array<NavItem & { group: string }> = [
    ...PRIMARY_NAV_ITEMS.map((item) => ({ ...item, group: 'Overview' })),
    ...NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label })),
    ),
];
