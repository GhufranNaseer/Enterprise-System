export interface AttendanceReportRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    working_days: number;
    present: number;
    on_time: number;
    late: number;
    half_day: number;
    leaves: number;
    holidays_and_off: number;
    absent: number;
    total_minutes: number;
    total_hours: string;
    deductions: number;
    net_payable_days: number;
    active_days: number;
}

export interface LeaveReportRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    approved_days: number;
    pending_days: number;
    rejected_days: number;
    upcoming_days: number;
    paid_days: number;
    unpaid_days: number;
    quota_allocated: number;
    quota_remaining: number;
}

export interface LeaveBreakdownEntry {
    id: number;
    date: string;
    leave_type: string;
    color: string;
    duration: string;
    paid: boolean;
    status: string;
    reason: string;
    approver: string;
}

export interface EmployeeLeaveBreakdownPayload {
    user_id: number;
    name: string;
    quotas: Array<{
        leave_type_id: number;
        name: string;
        color: string;
        allocated: number;
        used: number;
        remaining: number;
        is_eligible?: boolean;
    }>;
    approved: LeaveBreakdownEntry[];
    pending: LeaveBreakdownEntry[];
    upcoming: LeaveBreakdownEntry[];
}

export interface HrReportsPageProps {
    tab: 'attendance' | 'leaves';
    attendanceReport: {
        rows: AttendanceReportRow[];
        period_days: number;
        totals: {
            employees: number;
            present: number;
            late: number;
            half_day: number;
            leaves: number;
            absent: number;
            total_hours: string;
        };
    };
    leaveReport: {
        rows: LeaveReportRow[];
        totals: {
            employees: number;
            approved_days: number;
            pending_days: number;
            upcoming_days: number;
            paid_days: number;
            unpaid_days: number;
        };
    };
    filters: {
        start_date: string;
        end_date: string;
        employee_id: number | null;
        department_id: number | null;
        designation_id: number | null;
        search: string;
    };
    options: {
        employees: Array<{ id: number; name: string; code: string; designation: string }>;
        departments: Array<{ id: number; name: string }>;
        designations: Array<{ id: number; name: string }>;
    };
    can: {
        attendance_report: boolean;
        leave_report: boolean;
    };
}
