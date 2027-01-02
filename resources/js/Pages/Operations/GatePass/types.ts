export interface GatePassItemRow {
    id?: number;
    item_name: string;
    quantity: number | string;
    returned_quantity?: number | string;
    unit?: string | null;
    serial_number?: string | null;
    condition?: string | null;
}

export interface GatePassRecord {
    id: number;
    request_number: string;
    request_date: string;
    type: string;
    return_type: string;
    purpose: string;
    from_location?: string | null;
    to_location?: string | null;
    vehicle_number?: string | null;
    driver_name?: string | null;
    expected_return_date?: string | null;
    status: string;
    qr_code?: string | null;
    remarks?: string | null;
    items_count?: number;
    requester?: { id: number; name: string; email?: string; image?: string | null } | null;
    department?: { id: number; team_name: string } | null;
    items?: GatePassItemRow[];
    approval_logs?: { id: number; action: string; remarks?: string | null; created_at: string; user?: { name: string } | null }[];
}
