export type ThemeMode = 'light' | 'dark';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    role: string;
    role_label?: string;
    roles: string[];
    is_super_admin?: boolean;
    customised_permissions?: boolean;
    permissions: string[];
    permission_scopes?: Record<string, string>;
    initials: string;
    image_url?: string | null;
    department: string;
    employee_id?: number | null;
}

export interface SharedProps {
    app: {
        name: string;
    };
    auth: {
        user: AuthUser | null;
    };
    flash: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

export type BadgeVariant =
    | 'default'
    | 'secondary'
    | 'outline'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info';

export type ModuleKey =
    | 'leads'
    | 'clients'
    | 'employees'
    | 'attendance'
    | 'leaves'
    | 'shifts'
    | 'holidays'
    | 'work-orders'
    | 'events'
    | 'projects'
    | 'tasks'
    | 'timesheets'
    | 'daily-reports'
    | 'proposals'
    | 'invoices'
    | 'credit-notes'
    | 'products'
    | 'warehouses'
    | 'inventory'
    | 'procurement'
    | 'purchase-requests'
    | 'purchase-orders'
    | 'vendors'
    | 'reports'
    | 'settings'
    | 'roles-permissions';

export type ModuleViewPattern =
    | 'table'
    | 'kanban'
    | 'calendar'
    | 'cards'
    | 'matrix'
    | 'settings'
    | 'analytics';

export interface DemoMetric {
    label: string;
    value: string;
    change?: string;
    tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}

export interface DemoRecord {
    id: string;
    code: string;
    title: string;
    subtitle?: string;
    owner?: string;
    category?: string;
    status: string;
    statusVariant: BadgeVariant;
    priority?: string;
    date?: string;
    amount?: string;
    progress?: number;
    meta?: Record<string, string>;
}

export interface ModuleDefinition {
    key: ModuleKey;
    title: string;
    group: string;
    href: string;
    description: string;
    primaryActionLabel: string;
    supportsApprovals?: boolean;
    preferredView: ModuleViewPattern;
    availableViews?: ModuleViewPattern[];
    columns: {
        key: string;
        label: string;
        align?: 'left' | 'right' | 'center';
        hideOnMobile?: boolean;
    }[];
    filters: {
        statuses: string[];
        categories?: string[];
    };
    metrics: DemoMetric[];
    records: DemoRecord[];
    formFields: {
        name: string;
        label: string;
        type: 'text' | 'select' | 'combobox' | 'date' | 'textarea' | 'number' | 'file';
        placeholder?: string;
        options?: string[];
        required?: boolean;
    }[];
}
