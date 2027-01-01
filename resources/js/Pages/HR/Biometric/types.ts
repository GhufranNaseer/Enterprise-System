export interface BiometricDeviceItem {
    id: number;
    name: string;
    serial_number: string;
    ip_address: string;
    location: string;
    purpose: 'attendance' | 'gate_pass';
    is_active: boolean;
    mappings_count: number;
    last_heartbeat_label: string;
}

export interface BiometricMappingItem {
    id: number;
    user_id: number;
    employee_name: string;
    biometric_user_id: string;
    biometric_device_id: number | null;
    device_name: string;
    device_sn: string;
    is_active: boolean;
}

export interface BiometricRawLogItem {
    id: number;
    device_sn: string;
    biometric_user_id: string;
    employee_name: string;
    punch_time_label: string;
    state: string;
    status: string;
    error_message: string | null;
}

export interface BiometricSyncHistoryItem {
    id: number;
    device_name: string;
    records_fetched: number;
    records_processed: number;
    records_failed: number;
    status: string;
    notes: string;
    created_at_label: string;
}

export interface BiometricPageProps {
    tab: 'devices' | 'mappings' | 'raw_logs' | 'sync_history';
    devices: BiometricDeviceItem[];
    mappings: BiometricMappingItem[];
    rawLogs: BiometricRawLogItem[];
    syncHistories: BiometricSyncHistoryItem[];
    employees: Array<{ id: number; name: string; code: string }>;
    filters: {
        search: string;
        status: string;
    };
    can: {
        manage: boolean;
    };
}
