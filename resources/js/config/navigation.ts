import {
    BarChart3,
    Boxes,
    Briefcase,
    Building2,
    Calendar,
    CalendarClock,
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
            { label: 'Leads', href: '/leads', icon: Target, badge: '18' },
            { label: 'Clients', href: '/clients', icon: Building2 },
        ],
    },
    {
        id: 'hr',
        label: 'Human Resources',
        icon: Users,
        defaultOpen: true,
        items: [
            { label: 'Employees', href: '/employees', icon: Users },
            { label: 'Departments', href: '/departments', icon: Building2 },
            { label: 'Designations', href: '/designations', icon: Briefcase },
            { label: 'Attendance', href: '/attendance', icon: Clock },
            { label: 'Leaves', href: '/leaves', icon: CalendarOff, badge: '25' },
            { label: 'Shifts', href: '/shifts', icon: CalendarClock },
            { label: 'Holidays', href: '/holidays', icon: Calendar },
        ],
    },
    {
        id: 'operations',
        label: 'Operations',
        icon: ClipboardCheck,
        defaultOpen: true,
        items: [
            { label: 'Work Orders', href: '/work-orders', icon: ClipboardList, badge: '4' },
            { label: 'Events', href: '/events', icon: Calendar },
        ],
    },
    {
        id: 'projects',
        label: 'Projects & Work',
        icon: FolderKanban,
        defaultOpen: false,
        items: [
            { label: 'Projects', href: '/projects', icon: FolderKanban },
            { label: 'Tasks', href: '/tasks', icon: CheckSquare, badge: '12' },
            { label: 'Timesheets', href: '/timesheets', icon: Clock },
            { label: 'Daily Reports', href: '/daily-reports', icon: FileSpreadsheet },
        ],
    },
    {
        id: 'finance',
        label: 'Sales & Finance',
        icon: Receipt,
        defaultOpen: false,
        items: [
            { label: 'Proposals', href: '/proposals', icon: FileText },
            { label: 'Invoices', href: '/invoices', icon: Receipt },
            { label: 'Credit Notes', href: '/credit-notes', icon: FileCheck2 },
        ],
    },
    {
        id: 'inventory',
        label: 'Inventory',
        icon: Boxes,
        defaultOpen: false,
        items: [
            { label: 'Products', href: '/products', icon: Package },
            { label: 'Warehouses', href: '/warehouses', icon: Warehouse },
            { label: 'Inventory', href: '/inventory', icon: Boxes },
        ],
    },
    {
        id: 'procurement',
        label: 'Procurement',
        icon: ShoppingCart,
        defaultOpen: false,
        items: [
            { label: 'Procurement', href: '/procurement', icon: Briefcase },
            { label: 'Purchase Requests', href: '/purchase-requests', icon: ShoppingBag },
            { label: 'Purchase Orders', href: '/purchase-orders', icon: Truck },
            { label: 'Vendors', href: '/vendors', icon: Store },
        ],
    },
    {
        id: 'system',
        label: 'System',
        icon: Settings,
        defaultOpen: false,
        items: [
            { label: 'Reports', href: '/reports', icon: BarChart3 },
            { label: 'Components', href: '/components', icon: Package },
            { label: 'Settings', href: '/settings', icon: Settings },
            { label: 'Roles & Permissions', href: '/roles-permissions', icon: ShieldCheck },
        ],
    },
];

export const ALL_NAV_ITEMS: Array<NavItem & { group: string }> = [
    ...PRIMARY_NAV_ITEMS.map((item) => ({ ...item, group: 'Overview' })),
    ...NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({ ...item, group: group.label })),
    ),
];
