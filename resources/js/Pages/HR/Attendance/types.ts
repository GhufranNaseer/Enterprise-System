export type ViewMode =
    | 'summary'
    | 'by_member'
    | 'by_hour'
    | 'list'
    | 'by_map_location'
    | 'today'
    | 'audit_logs';

export interface DayHeader {
    day: number;
    date: string;
    weekday: string;
    is_today: boolean;
    is_weekend: boolean;
}

export interface DayCell {
    status:
        | 'present'
        | 'late'
        | 'half_day'
        | 'leave'
        | 'holiday'
        | 'day_off'
        | 'absent'
        | 'future'
        | 'before_joining';
    attendance_id?: number;
    count?: number;
    clock_in?: string;
    clock_out?: string;
    working_from?: string;
    source?: string;
    is_biometric?: boolean;
    late?: boolean;
    half_day?: boolean;
    shift_id?: number | null;
    shift_name?: string | null;
    occasion?: string | null;
    leave_type?: string | null;
}

export interface SummaryTotals {
    on_time: number;
    present: number;
    late: number;
    half_day: number;
    leave: number;
    holiday: number;
    day_off: number;
    absent: number;
    late_deduction: number;
    half_day_deduction: number;
    total_deductions: number;
    payable_days: number;
    total_days: number;
}

export interface SummaryRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    is_self: boolean;
    is_direct_report: boolean;
    department: string;
    designation: string;
    days: Record<number, DayCell>;
    totals: SummaryTotals;
}

export interface HourRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    days: Record<number, { hours: string; minutes: number; status: string; attendance_id?: number }>;
    total_minutes: number;
    total_hours_formatted: string;
}

export interface ByMemberData {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    total_hours_formatted: string;
    totals: SummaryTotals;
    entries: Array<{
        day: number;
        date: string;
        date_formatted: string;
        status: string;
        occasion?: string | null;
        clock_in: string;
        clock_out: string;
        working_from: string;
        source: string;
        is_biometric: boolean;
        hours: string;
        attendance_id: number | null;
    }>;
}

export interface MapLocationRow {
    id: number;
    user_id: number;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    department: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    latitude: number;
    longitude: number;
    late: boolean;
    half_day: boolean;
}

export interface AuditDiffItem {
    field: string;
    old: string;
    new: string;
}

export interface AuditLogRow {
    id: number;
    attendance_id: number | null;
    user_id: number;
    employee: string;
    employee_code: string;
    employee_image: string | null;
    employee_initials: string;
    department: string;
    attendance_date: string | null;
    attendance_date_label: string;
    performed_by: string;
    ip_address: string | null;
    device_sn: string | null;
    action: string;
    source: string;
    reason: string;
    changes: AuditDiffItem[];
    created_at: string;
}

export interface AttendanceRecord {
    id: number;
    user_id: number;
    employee_profile_id: number | null;
    employee_code: string;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    department: string;
    designation: string;
    shift_id: number | null;
    shift: string;
    shift_color: string;
    date: string;
    date_formatted: string;
    weekday: string;
    clock_in: string;
    clock_in_label: string;
    clock_out: string;
    clock_out_label: string | null;
    duration: string;
    working_from: string;
    source: string;
    is_biometric: boolean;
    device_or_ip: string | null;
    late: boolean;
    half_day: boolean;
    edit_reason?: string;
    can_edit: boolean;
    can_delete: boolean;
}

export interface TodayRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    status: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    source: string;
    is_biometric: boolean;
}

export interface DayDetailEntry {
    id: number;
    user_id: number;
    date: string;
    shift_id: number | null;
    shift: string;
    shift_color: string;
    clock_in: string;
    clock_in_label: string;
    clock_out: string;
    clock_out_label: string;
    not_clocked_out: boolean;
    working_from: string;
    source: string;
    is_biometric: boolean;
    clock_in_ip: string | null;
    clock_out_ip: string | null;
    latitude: number | null;
    longitude: number | null;
    late: boolean;
    half_day: boolean;
    edit_reason: string;
    duration: string;
    can_edit: boolean;
    can_delete: boolean;
}

export interface DayDetail {
    user_id: number;
    employee_profile_id: number | null;
    employee_code: string;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    department: string;
    designation: string;
    date: string;
    date_formatted: string;
    total_hours: string;
    can_add_more: boolean;
    entries: DayDetailEntry[];
    audit_logs: Array<{
        id: number;
        action: string;
        source: string;
        device_sn: string | null;
        ip_address: string | null;
        performed_by: string;
        reason: string;
        changes: AuditDiffItem[];
        created_at: string;
    }>;
}

export interface PaginatedPayload<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

export interface AttendanceOptions {
    employees: Array<{
        id: number;
        name: string;
        code?: string;
        designation?: string;
        image_url?: string | null;
        initials?: string;
        department_id: number | null;
    }>;
    departments: Array<{ id: number; name: string }>;
    designations: Array<{ id: number; name: string }>;
    shifts: Array<{
        id: number;
        name: string;
        short_code?: string | null;
        color?: string | null;
        office_start_time: string;
        office_end_time: string;
    }>;
    leaveTypes: Array<{ id: number; type_name: string; color?: string; paid?: boolean }>;
}

export interface AttendancePageProps {
    view: ViewMode;
    month: number;
    year: number;
    daysInMonth: number;
    dayHeaders?: DayHeader[];
    summaryRows: SummaryRow[];
    hourRows: HourRow[];
    byMemberData: ByMemberData | null;
    mapLocations: MapLocationRow[];
    mapDate: string;
    auditLogs: PaginatedPayload<AuditLogRow> | null;
    records: PaginatedPayload<AttendanceRecord>;
    todayOverview: TodayRow[];
    todayDateFormatted?: string;
    todayStats: {
        total_employees: number;
        present: number;
        late: number;
        half_day: number;
        on_leave: number;
        absent: number;
    };
    selfClock?: {
        enabled: boolean;
        active_attendance_id: number | null;
        clocked_in_at: string | null;
        today_count: number;
        max_per_day: number;
        can_clock_in: boolean;
        can_clock_out: boolean;
    } | null;
    stats: {
        total: number;
        late: number;
        half_day: number;
        biometric?: number;
        month_present?: number;
        month_late?: number;
        month_half_day?: number;
        latest_date: string;
    };
    policyNotice?: {
        shift_label: string;
        timezone?: string;
        late_mark_duration: number;
        halfday_mark_time: string | null;
        late_mark_count_deduction?: number;
        half_day_count_deduction?: number;
        clockin_in_day: number;
    } | null;
    reportingTeamCount?: number;
    filters: {
        search: string;
        flag: string;
        source?: string;
        action_type?: string;
        reporting_team?: boolean;
        date: string;
        per_page: number;
        department_id: number | null;
        designation_id: number | null;
        employee_id: number | null;
    };
    options: AttendanceOptions;
    can?: {
        view_scope: string;
        add: boolean;
        edit: boolean;
        delete: boolean;
        view_logs: boolean;
        manage_settings?: boolean;
    };
}

export const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

export function formatSourceLabel(src: string, isBio?: boolean): string {
    if (src === 'biometric' || isBio) return 'Biometric';
    if (src === 'manual_admin' || src === 'manual') return 'Manual Admin';
    if (src === 'employee_self') return 'Self Clock';
    if (src === 'import') return 'CSV Import';
    if (src === 'bulk') return 'Bulk Mark';
    return src.replace(/_/g, ' ');
}
