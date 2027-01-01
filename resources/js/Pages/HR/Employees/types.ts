import type { EmployeeQuotaItem } from '@/components/erp/EmployeeLeaveQuotasPanel';
import type { PermissionModuleRow } from '@/components/erp/PermissionMatrixTable';

export interface EmployeeRow {
    id: number;
    user_id: number;
    employee_code: string;
    name: string;
    email: string;
    mobile: string;
    country_id: number | null;
    country: string;
    country_phonecode: number | null;
    gender: string;
    locale: string;
    image_url: string | null;
    role: string;
    role_label?: string;
    customised_permissions?: boolean;
    status: string;
    login_allowed: boolean;
    email_notifications: boolean;
    department_id: number | null;
    department: string;
    designation_id: number | null;
    designation: string;
    reporting_manager_id: number | null;
    reporting_manager: string;
    reporting_manager_image_url: string | null;
    joining_date: string;
    last_date?: string;
    probation_end_date?: string;
    notice_period_start_date?: string;
    notice_period_end_date?: string;
    date_of_birth: string;
    address: string;
    about_me: string;
    hourly_rate: string;
    slack_username: string;
    skills: string;
    employment_type: string;
    marital_status: string;
    extension_no: string;
    cnic_passport: string;
    father_husband_name: string;
}

export interface EmployeeDocumentItem {
    id: number;
    name: string;
    filename: string;
    url: string | null;
    download_url?: string;
    created_at: string | null;
}

export interface EmployeeContactItem {
    id: number;
    name: string;
    relationship: string | null;
    mobile: string | null;
    email: string | null;
    address?: string | null;
}

export interface QuickProfilePayload {
    documents: EmployeeDocumentItem[];
    contacts: EmployeeContactItem[];
    quotas: EmployeeQuotaItem[];
    recent_leaves: Array<{ id: number; type: string; color: string; date: string; duration: string; status: string }>;
    can_update_quotas?: boolean;
}

export interface EmployeesIndexProps {
    employees: {
        data: EmployeeRow[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; active: number; inactive: number; departments: number };
    filters: { search: string; department_id: string; status: string; per_page: number };
    nextEmployeeCode: string;
    departments: Array<{ id: number; name: string }>;
    designations: Array<{ id: number; name: string }>;
    managers: Array<{ id: number; name: string; image_url: string | null; initials: string }>;
    countries: Array<{ id: number; iso: string; nicename: string; phonecode: number }>;
    roles: Array<{ id: number; name: string; display_name?: string | null }>;
    can?: {
        view_scope: string;
        add: boolean;
        edit_scope: string;
        delete_scope: string;
        change_role: boolean;
        manage_permissions: boolean;
        update_leaves_quota?: boolean;
    };
}

export interface EmployeeShowProps {
    tab: string;
    employee: {
        id: number;
        user_id: number;
        employee_code: string;
        name: string;
        email: string;
        mobile: string;
        gender: string;
        status: string;
        image_url: string | null;
        initials: string;
        country: string;
        role: string;
        role_label: string;
        is_admin: boolean;
        customised_permissions: boolean;
        department: string;
        designation: string;
        reporting_manager: string;
        joining_date: string;
        last_date?: string | null;
        probation_end_date?: string | null;
        notice_period_start_date?: string | null;
        notice_period_end_date?: string | null;
        is_on_probation?: boolean;
        is_on_notice?: boolean;
        date_of_birth: string;
        employment_type: string;
        marital_status: string;
        hourly_rate: string;
        extension_no: string;
        cnic_passport: string;
        father_husband_name: string;
        address: string;
        about_me: string;
        skills: string[];
    };
    directReports?: Array<{
        id: number;
        name: string;
        designation: string;
        status: string;
        image_url: string | null;
        initials: string;
    }>;
    documents: EmployeeDocumentItem[];
    contacts: EmployeeContactItem[];
    quotas: EmployeeQuotaItem[];
    leaves: Array<{
        id: number;
        type: string;
        color: string;
        date: string;
        duration: string;
        reason: string;
        status: string;
        approver: string;
    }>;
    leaveStats?: { total: number; approved: number; pending: number; rejected: number };
    attendances?: Array<{
        id: number;
        date: string;
        clock_in: string;
        clock_out: string;
        shift: string;
        source: string;
        late: boolean;
        half_day: boolean;
    }>;
    attendanceStats?: { total: number; late: number; half_day: number };
    shifts: Array<{ id: number; date: string; shift: string; timing: string }>;
    permissionModules: PermissionModuleRow[];
    roles: Array<{ id: number; name: string; display_name: string | null }>;
    can: {
        edit_profile: boolean;
        change_role: boolean;
        manage_permissions: boolean;
        view_documents?: boolean;
        manage_documents: boolean;
        edit_documents?: boolean;
        delete_documents?: boolean;
        manage_contacts: boolean;
        view_shifts?: boolean;
        view_leaves_quota: boolean;
        update_leaves_quota?: boolean;
    };
}
