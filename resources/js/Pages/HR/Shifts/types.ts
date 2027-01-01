export interface ShiftRow {
    id: number;
    name: string;
    short_code: string;
    color: string;
    office_start_time: string;
    office_end_time: string;
    halfday_mark_time: string;
    late_mark_duration: number;
    clockin_in_day: number;
    early_clock_in: number | null;
    office_open_days: number[];
    is_default: boolean;
    is_day_off: boolean;
}

export interface RosterDayHeader {
    day: number;
    date: string;
    weekday: string;
    is_today: boolean;
    is_weekend: boolean;
}

export interface RosterCell {
    type: 'scheduled' | 'day_off_override' | 'leave' | 'holiday' | 'weekly_off' | 'default';
    schedule_id?: number;
    shift_id?: number | null;
    label: string;
    shift_name: string;
    color: string;
    timing: string;
    remarks?: string | null;
}

export interface RosterEmployeeRow {
    user_id: number;
    employee_id: number;
    employee_code: string;
    name: string;
    image_url: string | null;
    initials: string;
    department: string;
    designation: string;
    days: Record<number, RosterCell>;
}

export interface ShiftChangeRequestRow {
    id: number;
    user_id: number;
    employee_name: string;
    employee_image_url: string | null;
    date: string;
    date_label: string;
    current_shift: string;
    requested_shift_id: number;
    requested_shift: string;
    requested_shift_color: string;
    reason: string;
    status: 'waiting' | 'accepted' | 'rejected';
    reviewer_name: string | null;
    can_review: boolean;
    can_delete: boolean;
}

export interface ShiftsPageProps {
    tab: 'shifts' | 'roster' | 'change_requests';
    month: number;
    year: number;
    shifts: ShiftRow[];
    shiftChangeRequests?: ShiftChangeRequestRow[];
    allowShiftChange?: boolean;
    roster: {
        daysInMonth: number;
        dayHeaders: RosterDayHeader[];
        rosterRows: RosterEmployeeRow[];
        scheduledOverridesCount: number;
    };
    attendanceSetting: {
        office_start_time: string;
        office_end_time: string;
        late_mark_duration: number;
        late_mark_count_deduction: number;
        half_day_count_deduction: number;
        default_shift_id: number | null;
    } | null;
    filters: {
        department_id: number | null;
        employee_id: number | null;
        search: string;
    };
    options: {
        departments: Array<{ id: number; name: string }>;
        employees: Array<{ id: number; name: string; code: string; designation: string }>;
    };
    can: {
        manage: boolean;
        view_roster: boolean;
        manage_settings: boolean;
    };
}
