export interface AttachmentItem {
    id: number;
    filename: string;
    size: string;
    url: string | null;
    download_url: string;
}

export interface LeaveRow {
    id: number;
    user_id: number;
    employee_profile_id: number | null;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    employee_code: string;
    department: string;
    designation: string;
    is_self: boolean;
    is_direct_report: boolean;
    leave_type_id: number;
    leave_type: string;
    leave_badge_code?: string | null;
    leave_color: string;
    paid: boolean;
    duration: string;
    half_day_type: string | null;
    is_multiple: boolean;
    multiple_count: number;
    pending_in_group: number;
    leave_date: string;
    leave_date_label: string;
    end_date_label: string | null;
    weekday: string;
    date_tag: 'Today' | 'Tomorrow' | null;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    manager_status_permission: string | null;
    approve_reason: string | null;
    reject_reason: string | null;
    approver: string;
    approver_profile_id: number | null;
    approver_image: string | null;
    approver_initials: string;
    approver_designation: string | null;
    approved_at_label: string | null;
    group_token: string | null;
    attachments: AttachmentItem[];
    can_approve: boolean;
    can_pre_approve: boolean;
    can_reject: boolean;
    can_edit: boolean;
    can_delete: boolean;
}

export interface RelatedLeaveItem {
    id: number;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    leave_type: string;
    leave_color: string;
    paid: boolean;
    leave_date: string;
    leave_date_label: string;
    weekday: string;
    duration: string;
    status: 'pending' | 'approved' | 'rejected';
    manager_status_permission: string | null;
    reason: string;
    approve_reason: string | null;
    reject_reason: string | null;
    approver: string;
    attachments: AttachmentItem[];
    can_approve: boolean;
    can_pre_approve: boolean;
    can_reject: boolean;
    can_delete: boolean;
}

export interface CalendarLeave {
    id: number;
    user_id: number;
    employee: string;
    leave_type: string;
    leave_color: string;
    leave_date: string;
    duration: string;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    group_token?: string | null;
}

export interface QuotaCard {
    leave_type_id: number;
    name: string;
    color: string;
    paid: boolean;
    monthly_limit: number;
    show_counter_on_create: boolean;
    allocated: number | null;
    used: number | null;
    remaining: number | null;
}

export type SortKey = 'employee' | 'leave_date' | 'duration' | 'status' | 'approved_by' | 'leave_type' | 'paid';

export interface DecisionTarget {
    id: number;
    employee: string;
    summary: string;
    scope: 'group' | 'single';
}

export interface LeavesPageProps {
    view?: 'list' | 'personal' | 'calendar';
    month?: number;
    year?: number;
    calendarLeaves?: CalendarLeave[];
    leaves: {
        data: LeaveRow[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; approved: number; pending: number; rejected: number };
    personalQuotas?: QuotaCard[];
    holidayDates?: string[];
    reportingTeamCount?: number;
    reportingPermission?: string;
    filters: {
        search: string;
        status: string;
        leave_type_id: string;
        employee_id: string;
        start_date: string;
        end_date: string;
        reporting_team: boolean;
        sort?: SortKey;
        dir?: 'asc' | 'desc';
        per_page: number;
    };
    employees: Array<{
        id: number;
        name: string;
        code: string;
        designation?: string;
        image_url: string | null;
        initials: string;
    }>;
    leaveTypes: Array<{
        id: number;
        name: string;
        badge_code?: string | null;
        color: string;
        paid: boolean;
        monthly_limit?: number;
        show_counter_on_create: boolean;
    }>;
    can?: {
        view_scope: string;
        add: boolean;
        can_assign_others?: boolean;
        edit_scope: string;
        delete_scope: string;
        approve: boolean;
        delete_approved: boolean;
        manage_leave_settings?: boolean;
    };
}

export function toYmd(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function statusVariant(s: string): 'success' | 'danger' | 'warning' {
    return s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'warning';
}
