export interface LeaveTypeItem {
    id: number;
    name: string;
    badge_code: string;
    color: string;
    annual_quota: number;
    no_of_leaves: number;
    monthly_limit: number;
    paid: boolean;
    show_in_report_grid: boolean;
    show_in_report_csv: boolean;
    show_counter_on_create: boolean;
    effective_after: number | null;
    effective_type: 'days' | 'months';
    unused_leave: 'carry forward' | 'lapse' | 'paid';
    encashed: boolean;
    allowed_probation: boolean;
    allowed_notice: boolean;
    gender: string[];
    marital_status: string[];
    department: string[];
    designation: string[];
    role: string[];
    custom_overrides_count: number;
}

export interface OptionItem {
    id: number;
    name: string;
    display_name?: string | null;
}

export interface ShiftOption {
    id: number;
    name: string;
    short_code?: string | null;
    color?: string | null;
    office_start_time: string;
    office_end_time: string;
}

export interface AttendanceSettingData {
    office_start_time: string;
    office_end_time: string;
    halfday_mark_time: string | null;
    late_mark_duration: number;
    late_mark_count_deduction: number;
    half_day_count_deduction: number;
    clockin_in_day: number;
    employee_clock_in_out: boolean;
    show_clock_in_button: boolean;
    auto_clock_in: boolean;
    auto_clock_in_location: 'office' | 'home';
    save_current_location: boolean;
    ip_check: boolean;
    ip_address: string[];
    radius_check: boolean;
    radius: number;
    week_start_from: string;
    allow_shift_change: boolean;
    alert_after_status: boolean;
    alert_after: number;
    monthly_report?: boolean;
    monthly_report_roles?: string[];
    default_shift_id: number | null;
    office_open_days: number[];
}

export interface LeaveSettingData {
    leaves_start_from: 'joining_date' | 'year_start';
    year_starts_from: number;
    manager_permission: 'pre-approve' | 'approved' | 'cannot-approve';
}

export interface BusinessAddressItem {
    id: number;
    location: string;
    address: string;
    tax_name: string | null;
    tax_number: string | null;
    latitude: number | null;
    longitude: number | null;
    is_default: boolean;
}

export interface CompanySettingData {
    company_name: string;
    company_email: string | null;
    company_phone: string | null;
    website: string | null;
    timezone: string;
    date_format: string;
    time_format: string;
    currency_code: string;
    currency_symbol: string;
    logo?: string | null;
}

export interface ModuleSettingItem {
    module_name: string;
    display_name: string;
    type?: 'admin' | 'employee' | 'client';
    is_active: boolean;
}

export interface ProfileUserData {
    name: string;
    email: string;
    mobile: string;
    locale: string;
    email_notifications: boolean;
}

export interface SmtpSettingData {
    mail_driver: 'smtp' | 'sendmail' | 'log';
    mail_host: string | null;
    mail_port: string;
    mail_username: string | null;
    mail_from_name: string;
    mail_from_email: string;
    mail_encryption: 'tls' | 'ssl' | 'none';
    verified: boolean;
}

export interface NotificationEventSetting {
    slug: string;
    setting_name: string;
    send_email: boolean;
    send_push: boolean;
}

export interface SettingsPageProps {
    tab: 'attendance' | 'leaves' | 'leave_types' | 'business_addresses' | 'company' | 'profile' | 'modules' | 'smtp' | 'notifications';
    attendanceSetting: AttendanceSettingData;
    leaveSetting: LeaveSettingData;
    leaveTypes: LeaveTypeItem[];
    businessAddresses?: BusinessAddressItem[];
    companySetting?: CompanySettingData;
    moduleSettings?: Record<'admin' | 'employee' | 'client', ModuleSettingItem[]>;
    profileUser?: ProfileUserData | null;
    smtpSetting?: SmtpSettingData;
    notificationEvents?: NotificationEventSetting[];
    shifts: ShiftOption[];
    departments: OptionItem[];
    designations: OptionItem[];
    roles: OptionItem[];
    can?: {
        manage_attendance: boolean;
        manage_leaves: boolean;
    };
}
