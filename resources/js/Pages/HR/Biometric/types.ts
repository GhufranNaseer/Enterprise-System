export interface BiometricDevice {
    id: number;
    name: string;
    serial_number: string;
    ip_address?: string | null;
    port?: number | null;
    timezone?: string | null;
    location?: string | null;
    is_active: boolean;
    last_sync_at?: string | null;
    mappings_count?: number;
}

export interface BiometricMapping {
    id: number;
    user_id: number;
    biometric_user_id: string;
    biometric_device_id?: number | null;
    is_active: boolean;
    user?: { id: number; name: string; email: string } | null;
    device?: { id: number; name: string; serial_number: string } | null;
}

export interface MachineUser {
    biometric_user_id: string;
    device_sn: string;
    punch_count: number;
    last_punch: string;
    is_mapped: boolean;
    mapped_user_name?: string | null;
    mapping_id?: number | null;
}

export interface MappingStats {
    total: number;
    mapped: number;
    unmapped: number;
    rate: number;
}

export interface BiometricRawLog {
    id: number;
    device_sn: string;
    biometric_user_id: string;
    user_id?: number | null;
    punch_time: string;
    device_time?: string | null;
    state: string;
    status: string;
    error_message?: string | null;
    raw_payload?: Record<string, unknown> | string | null;
    user?: { id: number; name: string; email: string } | null;
}

export interface BiometricSyncHistory {
    id: number;
    biometric_device_id?: number | null;
    device_sn?: string | null;
    sync_type?: string | null;
    started_at?: string | null;
    finished_at?: string | null;
    records_fetched: number;
    records_processed: number;
    records_failed: number;
    status: string;
    notes?: string | null;
    created_at: string;
    device?: { id: number; name: string; serial_number: string } | null;
}

export interface BiometricCommandItem {
    id: number;
    biometric_device_id: number;
    command: string;
    status: string;
    sent_at?: string | null;
    executed_at?: string | null;
    created_at: string;
    device?: { id: number; name: string; serial_number: string } | null;
}

export interface BiometricReportRow {
    id: number;
    date: string;
    employee: string;
    punch_in: string;
    punch_out: string;
    duration: string;
    late: boolean;
    half_day: boolean;
}

export interface BiometricStats {
    totalDevices: number;
    activeDevices: number;
    totalMappings: number;
    pendingLogs: number;
    failedLogs: number;
    processedToday: number;
}

export interface BiometricPermissions {
    view_dashboard: boolean;
    view_devices: boolean;
    manage_devices: boolean;
    view_mappings: boolean;
    manage_mappings: boolean;
    view_logs: boolean;
    reprocess_logs: boolean;
    view_history: boolean;
    view_commands: boolean;
    manage_commands: boolean;
    view_reports: boolean;
    export_reports: boolean;
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
}

export interface BiometricPageProps {
    activeTab: string;
    stats: BiometricStats;
    devices: BiometricDevice[];
    mappings: BiometricMapping[];
    machineUsers: Paginated<MachineUser>;
    mappingStats: MappingStats;
    unmappedEmployees?: { id: number; name: string; email: string }[];
    reportRows: Paginated<BiometricReportRow>;
    rawLogs: Paginated<BiometricRawLog>;
    syncHistories: Paginated<BiometricSyncHistory>;
    commands: BiometricCommandItem[];
    errorLogs: Paginated<{ id: number; biometric_raw_log_id?: number | null; error_type: string; error_message: string; created_at: string }>;
    can: BiometricPermissions;
    filters: {
        search: string;
        status: string;
        device_sn?: string;
        date?: string;
        hide_empty?: boolean;
        sync_type?: string;
        history_status?: string;
    };
    employees?: { id: number; name: string; email: string }[];
}
