import { useEffect, useId, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Calendar,
    Check,
    Clock,
    Download,
    ExternalLink,
    Eye,
    FileText,
    Fingerprint,
    History,
    LogIn,
    LogOut,
    MapPin,
    Pencil,
    Plane,
    Plus,
    RotateCcw,
    Search,
    Settings2,
    ShieldCheck,
    Star,
    Trash2,
    Upload,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { EmptyState } from '@/components/erp/EmptyState';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { PageHeader } from '@/components/erp/PageHeader';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type ViewMode =
    | 'summary'
    | 'by_member'
    | 'by_hour'
    | 'list'
    | 'by_map_location'
    | 'today'
    | 'audit_logs';

interface DayHeader {
    day: number;
    date: string;
    weekday: string;
    is_today: boolean;
    is_weekend: boolean;
}

interface DayCell {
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

interface SummaryTotals {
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

interface SummaryRow {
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

interface HourRow {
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

interface ByMemberData {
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

interface MapLocationRow {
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

interface AuditDiffItem {
    field: string;
    old: string;
    new: string;
}

interface AuditLogRow {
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

interface AttendanceRecord {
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

interface TodayRow {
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

interface DayDetailEntry {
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

interface DayDetail {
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

interface PaginatedPayload<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface Props {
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
    options: {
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
    };
    can?: {
        view_scope: string;
        add: boolean;
        edit: boolean;
        delete: boolean;
        view_logs: boolean;
        manage_settings?: boolean;
    };
}

const MONTHS = [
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

function formatSourceLabel(src: string, isBio?: boolean): string {
    if (src === 'biometric' || isBio) return 'Biometric';
    if (src === 'manual_admin' || src === 'manual') return 'Manual Admin';
    if (src === 'employee_self') return 'Self Clock';
    if (src === 'import') return 'CSV Import';
    if (src === 'bulk') return 'Bulk Mark';
    return src.replace(/_/g, ' ');
}

export default function AttendanceIndex({
    view,
    month,
    year,
    daysInMonth,
    dayHeaders = [],
    summaryRows,
    hourRows,
    byMemberData,
    mapLocations,
    mapDate,
    auditLogs,
    records,
    todayOverview,
    todayDateFormatted,
    todayStats,
    selfClock,
    stats,
    policyNotice,
    reportingTeamCount = 0,
    filters,
    options,
    can,
}: Props) {
    const summaryCaptionId = useId();
    const hourCaptionId = useId();
    const [search, setSearch] = useState(filters.search ?? '');
    const [markOpen, setMarkOpen] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{ id: number; label: string } | null>(null);
    const [deleteReason, setDeleteReason] = useState('');

    useEffect(() => {
        setSearch(filters.search ?? '');
    }, [filters.search]);

    const defaultShift = useMemo(
        () =>
            options.shifts.find((s) => s.name.toLowerCase().includes('general')) ??
            options.shifts.find((s) => !s.name.toLowerCase().includes('off')) ??
            options.shifts[0],
        [options.shifts],
    );

    const todayYmd = useMemo(() => new Date().toISOString().slice(0, 10), []);

    const markForm = useForm({
        user_id: options.employees[0]?.id ? String(options.employees[0].id) : '',
        shift_id: defaultShift?.id ? String(defaultShift.id) : '',
        date: todayYmd,
        clock_in_time: defaultShift?.office_start_time?.slice(0, 5) || '09:00',
        clock_out_time: defaultShift?.office_end_time?.slice(0, 5) || '17:30',
        working_from: 'office',
        auto_detect_flags: false,
        late: false,
        half_day: false,
        overwrite_attendance: false,
        edit_reason: '',
    });

    const bulkForm = useForm({
        user_ids: [] as number[],
        mark_as: 'attendance' as 'attendance' | 'leave',
        mark_by: 'date_range' as 'date_range' | 'month',
        month,
        year,
        leave_type_id: options.leaveTypes[0]?.id ? String(options.leaveTypes[0].id) : '',
        leave_duration: 'single' as 'single' | 'half day',
        start_date: todayYmd,
        end_date: todayYmd,
        shift_id: defaultShift?.id ? String(defaultShift.id) : '',
        clock_in_time: defaultShift?.office_start_time?.slice(0, 5) || '09:00',
        clock_out_time: defaultShift?.office_end_time?.slice(0, 5) || '17:30',
        working_from: 'office',
        late: false,
        half_day: false,
        overwrite_attendance: false,
    });

    const importForm = useForm<{ file: File | null }>({
        file: null,
    });

    const navigate = (params: Record<string, string | number | boolean | null | undefined>) => {
        const nextReporting =
            params.reporting_team !== undefined
                ? Boolean(params.reporting_team)
                : Boolean(filters.reporting_team);

        router.get(
            '/attendance',
            {
                view,
                month,
                year,
                search,
                department_id: filters.department_id ?? '',
                designation_id: filters.designation_id ?? '',
                employee_id: filters.employee_id ?? '',
                flag: filters.flag,
                source: filters.source ?? 'all',
                action_type: filters.action_type ?? 'all',
                date: filters.date,
                per_page: filters.per_page,
                ...params,
                reporting_team: nextReporting ? '1' : '0',
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const hasActiveFilters =
        Boolean(filters.search) ||
        Boolean(filters.department_id) ||
        Boolean(filters.designation_id) ||
        Boolean(filters.employee_id) ||
        filters.flag !== 'all' ||
        (filters.source && filters.source !== 'all') ||
        (filters.action_type && filters.action_type !== 'all') ||
        Boolean(filters.date) ||
        Boolean(filters.reporting_team);

    const clearFilters = () => {
        setSearch('');
        router.get('/attendance', { view, month, year }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const openMarkDrawer = (presetUserId?: number, presetDate?: string) => {
        setEditingId(null);
        markForm.clearErrors();
        markForm.setData({
            user_id: presetUserId
                ? String(presetUserId)
                : options.employees[0]?.id
                  ? String(options.employees[0].id)
                  : '',
            shift_id: defaultShift?.id ? String(defaultShift.id) : '',
            date: presetDate ?? todayYmd,
            clock_in_time: defaultShift?.office_start_time?.slice(0, 5) || '09:00',
            clock_out_time: defaultShift?.office_end_time?.slice(0, 5) || '17:30',
            working_from: 'office',
            auto_detect_flags: false,
            late: false,
            half_day: false,
            overwrite_attendance: false,
            edit_reason: '',
        });
        setMarkOpen(true);
    };

    const openEditDrawer = (rec: {
        id: number;
        user_id: number;
        shift_id: number | null;
        date: string;
        clock_in: string;
        clock_out: string;
        working_from: string;
        late: boolean;
        half_day: boolean;
        edit_reason?: string;
    }) => {
        setEditingId(rec.id);
        markForm.clearErrors();
        markForm.setData({
            user_id: String(rec.user_id),
            shift_id: rec.shift_id ? String(rec.shift_id) : '',
            date: rec.date,
            clock_in_time: rec.clock_in || '09:00',
            clock_out_time: rec.clock_out || '',
            working_from: rec.working_from || 'office',
            auto_detect_flags: false,
            late: rec.late,
            half_day: rec.half_day,
            overwrite_attendance: false,
            edit_reason: rec.edit_reason || '',
        });
        setMarkOpen(true);
    };

    const openDayDetail = async (userId: number, dateStr: string) => {
        setDetailOpen(true);
        setDetailLoading(true);
        try {
            const res = await fetch(
                `/attendance/show-day?user_id=${userId}&date=${encodeURIComponent(dateStr)}`,
                { headers: { Accept: 'application/json' } },
            );
            if (res.ok) {
                const json = (await res.json()) as DayDetail;
                setDayDetail(json);
            } else {
                toast.error('Unable to load day details.');
                setDetailOpen(false);
            }
        } finally {
            setDetailLoading(false);
        }
    };

    const submitMark = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingId) {
            markForm.put(`/attendance/${editingId}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setMarkOpen(false);
                    toast.success('Attendance updated.');
                    if (detailOpen && dayDetail) {
                        openDayDetail(dayDetail.user_id, dayDetail.date);
                    }
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update attendance.'),
            });
        } else {
            markForm.post('/attendance', {
                preserveScroll: true,
                onSuccess: () => {
                    setMarkOpen(false);
                    toast.success('Attendance marked.');
                    if (detailOpen && dayDetail) {
                        openDayDetail(dayDetail.user_id, dayDetail.date);
                    }
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to mark attendance.'),
            });
        }
    };

    const submitBulk = (e: React.FormEvent) => {
        e.preventDefault();
        bulkForm.post('/attendance/bulk-mark', {
            preserveScroll: true,
            onSuccess: () => {
                setBulkOpen(false);
                toast.success('Bulk mark applied.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Bulk mark failed.'),
        });
    };

    const submitImport = (e: React.FormEvent) => {
        e.preventDefault();
        importForm.post('/attendance/import', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setImportOpen(false);
                importForm.reset();
                toast.success('Attendance CSV imported.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'CSV import failed.'),
        });
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/attendance/${deleteTarget.id}`, {
            data: { reason: deleteReason || 'Deleted by administrator' },
            preserveScroll: true,
            onSuccess: () => {
                setDeleteTarget(null);
                setDeleteReason('');
                toast.error('Attendance record deleted.');
                if (detailOpen && dayDetail) {
                    setDetailOpen(false);
                }
            },
        });
    };

    const toggleBulkUser = (id: number) => {
        const exists = bulkForm.data.user_ids.includes(id);
        bulkForm.setData(
            'user_ids',
            exists ? bulkForm.data.user_ids.filter((u) => u !== id) : [...bulkForm.data.user_ids, id],
        );
    };

    const selectAllBulkUsers = () => {
        if (bulkForm.data.user_ids.length === options.employees.length) {
            bulkForm.setData('user_ids', []);
        } else {
            bulkForm.setData(
                'user_ids',
                options.employees.map((e) => e.id),
            );
        }
    };

    const exportUrl = useMemo(() => {
        const params = new URLSearchParams();
        params.set('month', String(month));
        params.set('year', String(year));
        if (filters.department_id) params.set('department_id', String(filters.department_id));
        if (filters.designation_id) params.set('designation_id', String(filters.designation_id));
        if (filters.employee_id) params.set('employee_id', String(filters.employee_id));
        if (filters.flag && filters.flag !== 'all') params.set('flag', filters.flag);
        if (filters.source && filters.source !== 'all') params.set('source', filters.source);
        return `/attendance/export?${params.toString()}`;
    }, [month, year, filters]);

    const resolvedHeaders: DayHeader[] = useMemo(() => {
        if (dayHeaders.length === daysInMonth) return dayHeaders;
        return Array.from({ length: daysInMonth }, (_, i) => {
            const d = i + 1;
            const dateObj = new Date(year, month - 1, d);
            const ymd = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            return {
                day: d,
                date: ymd,
                weekday: dateObj.toLocaleDateString('en-US', { weekday: 'short' }),
                is_today: ymd === todayYmd,
                is_weekend: dateObj.getDay() === 0,
            };
        });
    }, [dayHeaders, daysInMonth, month, year, todayYmd]);

    const yearOptions = useMemo(() => {
        const current = new Date().getFullYear();
        const base = Math.max(current, year);
        return [base + 1, base, base - 1, base - 2, base - 3, base - 4];
    }, [year]);

    const renderCellIcon = (cell: DayCell) => {
        switch (cell.status) {
            case 'present':
                return <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
            case 'late':
                return <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
            case 'half_day':
                return <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400">½</span>;
            case 'leave':
                return <Plane className="h-3 w-3 text-sky-600 dark:text-sky-400" />;
            case 'holiday':
                return <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500/20" />;
            case 'day_off':
                return <span className="text-[9px] font-semibold text-muted-foreground">OFF</span>;
            case 'absent':
                return <X className="h-3.5 w-3.5 text-rose-500/80" />;
            default:
                return <span className="text-[10px] text-muted-foreground/50">–</span>;
        }
    };

    const tabs: Array<{ key: ViewMode; label: string; icon: React.ReactNode }> = [
        { key: 'summary', label: 'Summary', icon: <Calendar className="h-3.5 w-3.5" /> },
        { key: 'by_member', label: 'By Member', icon: <UserCheck className="h-3.5 w-3.5" /> },
        { key: 'by_hour', label: 'By Hour', icon: <Clock className="h-3.5 w-3.5" /> },
        { key: 'list', label: 'List View', icon: <FileText className="h-3.5 w-3.5" /> },
        { key: 'by_map_location', label: 'Map Location', icon: <MapPin className="h-3.5 w-3.5" /> },
        { key: 'today', label: 'Today Overview', icon: <Users className="h-3.5 w-3.5" /> },
        ...(!can || can.view_logs
            ? [{ key: 'audit_logs' as ViewMode, label: 'Audit Logs', icon: <History className="h-3.5 w-3.5" /> }]
            : []),
    ];

    return (
        <AppLayout>
            <Head title="Attendance" />

            <PageHeader
                title="Attendance"
                description="Track biometric & manual punches, monthly payable summary, hours worked, and audit trails (Asia/Karachi PKT)."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Attendance' },
                ]}
                actions={
                    <>
                        {selfClock?.enabled && (
                            <>
                                {selfClock.can_clock_in && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                                        onClick={() =>
                                            router.post('/attendance/clock-in', { working_from: 'office' })
                                        }
                                    >
                                        <LogIn className="h-3.5 w-3.5" /> Clock In
                                    </Button>
                                )}
                                {selfClock.can_clock_out && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="border-amber-500/40 text-amber-700 dark:text-amber-400"
                                        onClick={() => router.post('/attendance/clock-out')}
                                    >
                                        <LogOut className="h-3.5 w-3.5" /> Clock Out ({selfClock.clocked_in_at})
                                    </Button>
                                )}
                            </>
                        )}

                        {can?.manage_settings && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/settings?tab=attendance">
                                    <Settings2 className="h-3.5 w-3.5" /> Policy Settings
                                </Link>
                            </Button>
                        )}

                        <Button variant="outline" size="sm" asChild>
                            <a href={exportUrl} download>
                                <Download className="h-3.5 w-3.5" /> Export CSV
                            </a>
                        </Button>

                        {(!can || can.add) && (
                            <>
                                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                                    <Upload className="h-3.5 w-3.5" /> Import CSV
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
                                    <Users className="h-3.5 w-3.5" /> Bulk Mark
                                </Button>
                                <Button size="sm" onClick={() => openMarkDrawer()}>
                                    <Plus className="h-3.5 w-3.5" /> Mark Attendance
                                </Button>
                            </>
                        )}
                    </>
                }
            />

            <div className="space-y-4">
                {policyNotice && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs text-foreground">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1 font-semibold text-primary">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Active Shift Policy:
                            </span>
                            <span>{policyNotice.shift_label}</span>
                            <span className="text-muted-foreground">
                                • Late grace: <strong className="text-foreground">{policyNotice.late_mark_duration}m</strong>
                            </span>
                            {policyNotice.halfday_mark_time && (
                                <span className="text-muted-foreground">
                                    • Half-day after: <strong className="text-foreground">{policyNotice.halfday_mark_time}</strong>
                                </span>
                            )}
                            {policyNotice.late_mark_count_deduction && (
                                <span className="text-muted-foreground">
                                    • Deductions:{' '}
                                    <strong className="text-foreground">
                                        {policyNotice.late_mark_count_deduction} Lates = 1d
                                    </strong>
                                    ,{' '}
                                    <strong className="text-foreground">
                                        {policyNotice.half_day_count_deduction ?? 2} Half-Days = 1d
                                    </strong>
                                </span>
                            )}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                            Timezone: {policyNotice.timezone ?? 'Asia/Karachi'}
                        </span>
                    </div>
                )}

                <KpiStrip
                    metrics={[
                        {
                            label: `${MONTHS[month - 1]} ${year} Punches`,
                            value: (stats.month_present ?? 0).toLocaleString(),
                            change: `${stats.total.toLocaleString()} all-time (${stats.latest_date})`,
                            tone: 'neutral',
                        },
                        {
                            label: 'Present Today',
                            value: todayStats.present.toLocaleString(),
                            change: `of ${todayStats.total_employees} active staff`,
                            tone: 'success',
                        },
                        {
                            label: `${MONTHS[month - 1]} Late / Half-Day`,
                            value: `${(stats.month_late ?? 0).toLocaleString()} / ${(stats.month_half_day ?? 0).toLocaleString()}`,
                            change: `${stats.late.toLocaleString()} late all-time`,
                            tone: 'warning',
                        },
                        {
                            label: 'Today Leave / Absent',
                            value: `${todayStats.on_leave} / ${todayStats.absent}`,
                            change: `${(stats.biometric ?? 0).toLocaleString()} biometric punches`,
                            tone: 'info',
                        },
                    ]}
                />

                {/* View Mode Tabs + Command Filter Bar */}
                <Card className="p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => navigate({ view: tab.key, page: 1 })}
                                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                                            view === tab.key
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {tab.icon}
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {(reportingTeamCount > 0 || filters.reporting_team) && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={filters.reporting_team ? 'default' : 'outline'}
                                    className="h-8 text-xs"
                                    onClick={() => navigate({ reporting_team: !filters.reporting_team, page: 1 })}
                                >
                                    <Users className="h-3.5 w-3.5" />
                                    Reporting Team
                                    {reportingTeamCount > 0 && (
                                        <span
                                            className={`ml-1 rounded-full px-1.5 text-[10px] font-semibold ${
                                                filters.reporting_team
                                                    ? 'bg-primary-foreground/20 text-primary-foreground'
                                                    : 'bg-muted text-muted-foreground'
                                            }`}
                                        >
                                            {reportingTeamCount}
                                        </span>
                                    )}
                                </Button>
                            )}
                        </div>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearFilters}
                                className="h-8 text-xs text-muted-foreground hover:text-foreground"
                            >
                                <RotateCcw className="h-3.5 w-3.5" /> Clear Filters
                            </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                        <form
                            className="relative"
                            onSubmit={(e) => {
                                e.preventDefault();
                                navigate({ search, page: 1 });
                            }}
                        >
                            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder={
                                    view === 'audit_logs'
                                        ? 'Employee, device SN, IP...'
                                        : 'Search name or code...'
                                }
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="h-8 pl-8 text-xs"
                            />
                        </form>

                        <Select
                            value={String(month)}
                            onValueChange={(v) => navigate({ month: Number(v), page: 1 })}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="Month" />
                            </SelectTrigger>
                            <SelectContent>
                                {MONTHS.map((m, idx) => (
                                    <SelectItem key={m} value={String(idx + 1)}>
                                        {m}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={String(year)}
                            onValueChange={(v) => navigate({ year: Number(v), page: 1 })}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="Year" />
                            </SelectTrigger>
                            <SelectContent>
                                {yearOptions.map((y) => (
                                    <SelectItem key={y} value={String(y)}>
                                        {y}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {options.employees.length > 1 && (
                            <Combobox
                                value={filters.employee_id ? String(filters.employee_id) : 'all'}
                                onValueChange={(v) =>
                                    navigate({ employee_id: !v || v === 'all' ? '' : v, page: 1 })
                                }
                                options={[
                                    { value: 'all', label: 'All Employees' },
                                    ...options.employees.map((emp) => ({
                                        value: String(emp.id),
                                        label: emp.name,
                                        sublabel: emp.code
                                            ? emp.designation
                                                ? `${emp.code} • ${emp.designation}`
                                                : emp.code
                                            : undefined,
                                        avatar: emp.image_url,
                                        initials: emp.initials,
                                    })),
                                ]}
                                placeholder="All Employees"
                                searchPlaceholder="Search employee..."
                            />
                        )}

                        <Select
                            value={filters.department_id ? String(filters.department_id) : 'all'}
                            onValueChange={(v) => navigate({ department_id: v === 'all' ? '' : v, page: 1 })}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {options.departments.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={filters.designation_id ? String(filters.designation_id) : 'all'}
                            onValueChange={(v) => navigate({ designation_id: v === 'all' ? '' : v, page: 1 })}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="All Designations" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Designations</SelectItem>
                                {options.designations.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {view === 'audit_logs' ? (
                            <div className="flex gap-1.5">
                                <Select
                                    value={filters.source || 'all'}
                                    onValueChange={(v) => navigate({ source: v, page: 1 })}
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="All Sources" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Sources</SelectItem>
                                        <SelectItem value="biometric">Biometric Device</SelectItem>
                                        <SelectItem value="manual_admin">Manual Admin</SelectItem>
                                        <SelectItem value="employee_self">Employee Self</SelectItem>
                                        <SelectItem value="import">CSV Import</SelectItem>
                                        <SelectItem value="bulk">Bulk Mark</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={filters.action_type || 'all'}
                                    onValueChange={(v) => navigate({ action_type: v, page: 1 })}
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="Action" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Actions</SelectItem>
                                        <SelectItem value="created">Created</SelectItem>
                                        <SelectItem value="updated">Updated</SelectItem>
                                        <SelectItem value="deleted">Deleted</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <Select
                                value={filters.flag || 'all'}
                                onValueChange={(v) => navigate({ flag: v, page: 1 })}
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="All Flags" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Flags</SelectItem>
                                    <SelectItem value="late">Late Only</SelectItem>
                                    <SelectItem value="half_day">Half Day Only</SelectItem>
                                </SelectContent>
                            </Select>
                        )}
                    </div>
                </Card>

                {/* 1. SUMMARY GRID (Exact Pms-badarexpo Matrix with Weekday Headers + Net Payable Days) */}
                {view === 'summary' &&
                    (summaryRows.length === 0 ? (
                        <EmptyState
                            title="No attendance rows matched"
                            description="Try adjusting the selected month, year, or employee filters."
                            actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
                            onAction={hasActiveFilters ? clearFilters : undefined}
                        />
                    ) : (
                        <Card className="overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                                <div className="flex flex-wrap items-center gap-3.5">
                                    <span className="font-semibold text-foreground">Legend:</span>
                                    <span className="inline-flex items-center gap-1">
                                        <Check className="h-3.5 w-3.5 text-emerald-600" /> On-Time
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5 text-amber-600" /> Late
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span className="font-bold text-orange-600">½</span> Half Day
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Plane className="h-3 w-3 text-sky-600" /> Leave
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Star className="h-3.5 w-3.5 text-amber-500" /> Holiday
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span className="font-semibold">OFF</span> Rest Day
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <X className="h-3.5 w-3.5 text-rose-500" /> Absent
                                    </span>
                                </div>
                                <span className="text-[11px]">
                                    Click any check-in cell to inspect punches &amp; biometric audit history
                                </span>
                            </div>

                            <div
                                tabIndex={0}
                                role="region"
                                aria-labelledby={summaryCaptionId}
                                className="overflow-auto max-h-[72vh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                            >
                                <table className="w-full border-separate border-spacing-0 text-xs">
                                    <caption id={summaryCaptionId} className="sr-only">
                                        Monthly attendance summary matrix for {MONTHS[month - 1]} {year}
                                    </caption>
                                    <thead className="sticky top-0 z-20 bg-card">
                                        <tr className="text-left text-muted-foreground">
                                            <th
                                                scope="col"
                                                className="sticky left-0 z-30 min-w-[210px] border-b border-r border-border bg-card px-3 py-2 font-semibold text-foreground"
                                            >
                                                Employee
                                            </th>
                                            {resolvedHeaders.map((dh) => (
                                                <th
                                                    key={dh.day}
                                                    scope="col"
                                                    className={`min-w-[32px] border-b border-border px-1 py-1.5 text-center ${
                                                        dh.is_today
                                                            ? 'bg-primary/10 text-primary'
                                                            : dh.is_weekend
                                                              ? 'bg-muted/60'
                                                              : 'bg-card'
                                                    }`}
                                                >
                                                    <span className="block text-[9px] uppercase tracking-tight opacity-75">
                                                        {dh.weekday.slice(0, 2)}
                                                    </span>
                                                    <span className="text-[11px] font-semibold tabular-nums">
                                                        {dh.day}
                                                    </span>
                                                </th>
                                            ))}
                                            <th
                                                scope="col"
                                                title="Present (On-Time + Late + Half-Day)"
                                                className="border-b border-l border-border bg-card px-2 py-2 text-center font-semibold text-emerald-600"
                                            >
                                                P
                                            </th>
                                            <th
                                                scope="col"
                                                title="Late Arrivals"
                                                className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-amber-600"
                                            >
                                                L
                                            </th>
                                            <th
                                                scope="col"
                                                title="Half Days"
                                                className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-orange-600"
                                            >
                                                HD
                                            </th>
                                            <th
                                                scope="col"
                                                title="Absent Days"
                                                className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-rose-600"
                                            >
                                                A
                                            </th>
                                            <th
                                                scope="col"
                                                title="Net Payable Days after Late & Half-Day Policy Deductions"
                                                className="border-b border-l border-border bg-card px-3 py-2 text-right font-semibold text-foreground whitespace-nowrap"
                                            >
                                                Payable
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {summaryRows.map((row) => {
                                            const t = row.totals;
                                            const payableTooltip = `Payable: ${t.payable_days}/${t.total_days} | Present: ${t.present} (On-Time: ${t.on_time}, Late: ${t.late}, Half-Day: ${t.half_day}) | Leaves: ${t.leave} | Holidays/Off: ${t.holiday + t.day_off} | Policy Deductions: -${t.total_deductions}d`;

                                            return (
                                                <tr key={row.user_id} className="group hover:bg-muted/30">
                                                    <th
                                                        scope="row"
                                                        className="sticky left-0 z-10 border-b border-r border-border bg-card group-hover:bg-muted/40 px-3 py-2 text-left font-normal"
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <Avatar className="h-6 w-6">
                                                                {row.image_url && (
                                                                    <AvatarImage src={row.image_url} alt={row.name} />
                                                                )}
                                                                <AvatarFallback className="text-[9px]">
                                                                    {row.initials}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1">
                                                                    <Link
                                                                        href={`/employees/${row.employee_id}`}
                                                                        className="truncate font-medium text-foreground hover:text-primary hover:underline max-w-[140px]"
                                                                    >
                                                                        {row.name}
                                                                    </Link>
                                                                    {row.is_self && (
                                                                        <span className="rounded bg-primary/10 px-1 text-[9px] font-semibold text-primary">
                                                                            You
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="truncate text-[10px] text-muted-foreground max-w-[155px]">
                                                                    {row.employee_code} • {row.designation !== '-' ? row.designation : row.department}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </th>

                                                    {resolvedHeaders.map((dh) => {
                                                        const cell = row.days[dh.day] ?? { status: 'future' };
                                                        const hasRecord = Boolean(cell.attendance_id);
                                                        const tipParts = [
                                                            `${dh.weekday}, ${dh.date}`,
                                                            hasRecord
                                                                ? `${cell.clock_in} – ${cell.clock_out || 'Not clocked out'} (${formatSourceLabel(cell.source || '', cell.is_biometric)})`
                                                                : cell.status.replace('_', ' '),
                                                            cell.occasion ? cell.occasion : null,
                                                        ].filter(Boolean);

                                                        return (
                                                            <td
                                                                key={dh.day}
                                                                className={`border-b border-border p-0.5 text-center ${
                                                                    dh.is_today
                                                                        ? 'bg-primary/5'
                                                                        : dh.is_weekend
                                                                          ? 'bg-muted/25'
                                                                          : ''
                                                                }`}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    title={tipParts.join(' • ')}
                                                                    onClick={() => {
                                                                        if (hasRecord) {
                                                                            openDayDetail(row.user_id, dh.date);
                                                                        } else if (
                                                                            (!can || can.add) &&
                                                                            cell.status !== 'before_joining'
                                                                        ) {
                                                                            openMarkDrawer(row.user_id, dh.date);
                                                                        }
                                                                    }}
                                                                    className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-accent transition-colors cursor-pointer"
                                                                >
                                                                    {renderCellIcon(cell)}
                                                                </button>
                                                            </td>
                                                        );
                                                    })}

                                                    <td className="border-b border-l border-border px-2 py-2 text-center font-semibold tabular-nums text-emerald-600">
                                                        {t.present}
                                                    </td>
                                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-amber-600">
                                                        {t.late}
                                                    </td>
                                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-orange-600">
                                                        {t.half_day}
                                                    </td>
                                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-rose-600">
                                                        {t.absent}
                                                    </td>
                                                    <td
                                                        title={payableTooltip}
                                                        className="border-b border-l border-border px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap"
                                                    >
                                                        <span className="text-foreground">{t.payable_days}</span>
                                                        <span className="text-muted-foreground font-normal">
                                                            {' '}
                                                            / {t.total_days}
                                                        </span>
                                                        {t.total_deductions > 0 && (
                                                            <span className="ml-1 rounded bg-amber-500/15 px-1 py-0.2 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                                                                -{t.total_deductions}d
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    ))}

                {/* 2. BY MEMBER VIEW */}
                {view === 'by_member' && (
                    <div className="space-y-4">
                        {byMemberData ? (
                            <>
                                <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-10 w-10">
                                            {byMemberData.image_url && (
                                                <AvatarImage src={byMemberData.image_url} alt={byMemberData.name} />
                                            )}
                                            <AvatarFallback>{byMemberData.initials}</AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <Link
                                                    href={`/employees/${byMemberData.employee_id}`}
                                                    className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                                >
                                                    {byMemberData.name}
                                                </Link>
                                                <Badge variant="secondary" className="text-[10px]">
                                                    {byMemberData.employee_code}
                                                </Badge>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {byMemberData.designation} • {byMemberData.department} • Total Worked:{' '}
                                                <strong className="text-foreground">
                                                    {byMemberData.total_hours_formatted}
                                                </strong>
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 text-xs">
                                        <Badge variant="success">Present: {byMemberData.totals.present}</Badge>
                                        <Badge variant="warning">Late: {byMemberData.totals.late}</Badge>
                                        <Badge variant="outline">Half Day: {byMemberData.totals.half_day}</Badge>
                                        <Badge variant="info">Leave: {byMemberData.totals.leave}</Badge>
                                        <Badge variant="secondary">
                                            Holidays/Off: {byMemberData.totals.holiday + byMemberData.totals.day_off}
                                        </Badge>
                                        <Badge variant="danger">Absent: {byMemberData.totals.absent}</Badge>
                                        <Badge variant="default">
                                            Payable: {byMemberData.totals.payable_days}/{byMemberData.totals.total_days}
                                        </Badge>
                                    </div>
                                </Card>

                                <Card className="overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                                <tr>
                                                    <th className="px-4 py-2.5">Date</th>
                                                    <th className="px-4 py-2.5">Status</th>
                                                    <th className="px-4 py-2.5">Clock In (PKT)</th>
                                                    <th className="px-4 py-2.5">Clock Out (PKT)</th>
                                                    <th className="px-4 py-2.5">Hours</th>
                                                    <th className="px-4 py-2.5">Source / Location</th>
                                                    <th className="px-4 py-2.5 text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {byMemberData.entries.map((entry) => (
                                                    <tr key={entry.date} className="hover:bg-muted/30">
                                                        <td className="px-4 py-2 font-medium text-foreground whitespace-nowrap">
                                                            {entry.date_formatted}
                                                        </td>
                                                        <td className="px-4 py-2">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <Badge
                                                                    variant={
                                                                        entry.status === 'present'
                                                                            ? 'success'
                                                                            : entry.status === 'late' ||
                                                                                entry.status === 'half_day'
                                                                              ? 'warning'
                                                                              : entry.status === 'absent'
                                                                                ? 'danger'
                                                                                : entry.status === 'leave'
                                                                                  ? 'info'
                                                                                  : 'secondary'
                                                                    }
                                                                    className="capitalize"
                                                                >
                                                                    {entry.status.replace('_', ' ')}
                                                                </Badge>
                                                                {entry.occasion && (
                                                                    <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                                                                        {entry.occasion}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-2 tabular-nums">{entry.clock_in}</td>
                                                        <td className="px-4 py-2 tabular-nums">{entry.clock_out}</td>
                                                        <td className="px-4 py-2 tabular-nums font-medium">
                                                            {entry.hours}
                                                        </td>
                                                        <td className="px-4 py-2">
                                                            {entry.attendance_id ? (
                                                                <span className="inline-flex items-center gap-1 text-muted-foreground capitalize">
                                                                    {entry.is_biometric && (
                                                                        <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                                                                    )}
                                                                    {formatSourceLabel(entry.source, entry.is_biometric)}{' '}
                                                                    • {entry.working_from}
                                                                </span>
                                                            ) : (
                                                                <span className="text-muted-foreground">—</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-2 text-right">
                                                            {entry.attendance_id ? (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 text-xs"
                                                                    onClick={() =>
                                                                        openDayDetail(byMemberData.user_id, entry.date)
                                                                    }
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" /> Details
                                                                </Button>
                                                            ) : (!can || can.add) &&
                                                              entry.status !== 'before_joining' ? (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 text-xs"
                                                                    onClick={() =>
                                                                        openMarkDrawer(byMemberData.user_id, entry.date)
                                                                    }
                                                                >
                                                                    <Plus className="h-3.5 w-3.5" /> Mark
                                                                </Button>
                                                            ) : null}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </Card>
                            </>
                        ) : (
                            <EmptyState
                                title="Select an employee"
                                description="Choose an employee from the filter bar above to inspect their daily attendance sheet."
                            />
                        )}
                    </div>
                )}

                {/* 3. BY HOUR MATRIX */}
                {view === 'by_hour' && (
                    <Card className="overflow-hidden">
                        <div
                            tabIndex={0}
                            role="region"
                            aria-labelledby={hourCaptionId}
                            className="overflow-auto max-h-[72vh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        >
                            <table className="w-full border-separate border-spacing-0 text-xs">
                                <caption id={hourCaptionId} className="sr-only">
                                    Monthly hours logged matrix for {MONTHS[month - 1]} {year}
                                </caption>
                                <thead className="sticky top-0 z-20 bg-card">
                                    <tr className="text-left text-muted-foreground">
                                        <th
                                            scope="col"
                                            className="sticky left-0 z-30 min-w-[200px] border-b border-r border-border bg-card px-3 py-2 font-semibold text-foreground"
                                        >
                                            Employee
                                        </th>
                                        {resolvedHeaders.map((dh) => (
                                            <th
                                                key={dh.day}
                                                scope="col"
                                                className="min-w-[44px] border-b border-border bg-card px-1 py-1.5 text-center"
                                            >
                                                <span className="block text-[9px] uppercase opacity-70">
                                                    {dh.weekday.slice(0, 2)}
                                                </span>
                                                <span className="text-[11px] font-semibold">{dh.day}</span>
                                            </th>
                                        ))}
                                        <th
                                            scope="col"
                                            className="border-b border-l border-border bg-card px-3 py-2 text-right font-semibold text-foreground whitespace-nowrap"
                                        >
                                            Total Hours
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {hourRows.map((row) => (
                                        <tr key={row.user_id} className="group hover:bg-muted/30">
                                            <th
                                                scope="row"
                                                className="sticky left-0 z-10 border-b border-r border-border bg-card group-hover:bg-muted/40 px-3 py-2 text-left font-normal"
                                            >
                                                <div className="font-medium text-foreground truncate max-w-[180px]">
                                                    {row.name}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                                                    {row.employee_code} • {row.department}
                                                </div>
                                            </th>
                                            {resolvedHeaders.map((dh) => {
                                                const cell = row.days[dh.day] ?? {
                                                    hours: '-',
                                                    minutes: 0,
                                                    status: 'future',
                                                };
                                                return (
                                                    <td
                                                        key={dh.day}
                                                        className="border-b border-border px-1 py-2 text-center text-[11px] tabular-nums"
                                                    >
                                                        {cell.attendance_id ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => openDayDetail(row.user_id, dh.date)}
                                                                className="font-medium text-primary hover:underline cursor-pointer"
                                                            >
                                                                {cell.hours}
                                                            </button>
                                                        ) : (
                                                            <span className="text-muted-foreground">{cell.hours}</span>
                                                        )}
                                                    </td>
                                                );
                                            })}
                                            <td className="border-b border-l border-border px-3 py-2 text-right font-semibold tabular-nums text-foreground whitespace-nowrap">
                                                {row.total_hours_formatted}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}

                {/* 4. LIST VIEW */}
                {view === 'list' &&
                    (records.data.length === 0 ? (
                        <EmptyState
                            title="No attendance records found"
                            description="No check-in punches matched your selected month and filters."
                            actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
                            onAction={hasActiveFilters ? clearFilters : undefined}
                        />
                    ) : (
                        <Card className="overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5">Employee</th>
                                            <th className="px-4 py-2.5">Date</th>
                                            <th className="px-4 py-2.5">Clock In</th>
                                            <th className="px-4 py-2.5">Clock Out</th>
                                            <th className="px-4 py-2.5">Duration</th>
                                            <th className="px-4 py-2.5">Shift</th>
                                            <th className="px-4 py-2.5">Source / Device</th>
                                            <th className="px-4 py-2.5">Flags</th>
                                            <th className="px-4 py-2.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {records.data.map((r) => (
                                            <tr key={r.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <Avatar className="h-7 w-7">
                                                            {r.employee_image && (
                                                                <AvatarImage src={r.employee_image} alt={r.employee} />
                                                            )}
                                                            <AvatarFallback>{r.employee_initials}</AvatarFallback>
                                                        </Avatar>
                                                        <div>
                                                            {r.employee_profile_id ? (
                                                                <Link
                                                                    href={`/employees/${r.employee_profile_id}`}
                                                                    className="font-medium text-foreground hover:text-primary hover:underline"
                                                                >
                                                                    {r.employee}
                                                                </Link>
                                                            ) : (
                                                                <span className="font-medium text-foreground">
                                                                    {r.employee}
                                                                </span>
                                                            )}
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {r.employee_code} • {r.department}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDayDetail(r.user_id, r.date)}
                                                        className="font-medium text-foreground hover:text-primary hover:underline cursor-pointer"
                                                    >
                                                        {r.date_formatted}
                                                    </button>
                                                    <div className="text-[10px] text-muted-foreground">{r.weekday}</div>
                                                </td>
                                                <td className="px-4 py-2.5 tabular-nums font-medium whitespace-nowrap">
                                                    {r.clock_in_label}
                                                </td>
                                                <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">
                                                    {r.clock_out_label ?? (
                                                        <span className="text-muted-foreground">Not Clocked Out</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 tabular-nums">{r.duration}</td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <span
                                                            className="h-2 w-2 rounded-full"
                                                            style={{ backgroundColor: r.shift_color }}
                                                        />
                                                        {r.shift}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1 font-medium">
                                                        {r.is_biometric && (
                                                            <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                                                        )}
                                                        <span>{formatSourceLabel(r.source, r.is_biometric)}</span>
                                                    </div>
                                                    {r.device_or_ip && (
                                                        <div className="text-[10px] font-mono text-muted-foreground">
                                                            {r.device_or_ip}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 whitespace-nowrap">
                                                    <div className="flex gap-1">
                                                        {r.late && <Badge variant="warning">Late</Badge>}
                                                        {r.half_day && <Badge variant="danger">Half Day</Badge>}
                                                        {!r.late && !r.half_day && (
                                                            <Badge variant="success">On-Time</Badge>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            title="View punch & audit details"
                                                            onClick={() => openDayDetail(r.user_id, r.date)}
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </Button>
                                                        {r.can_edit && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title="Edit attendance"
                                                                onClick={() => openEditDrawer(r)}
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}
                                                        {r.can_delete && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title="Delete attendance"
                                                                className="text-destructive"
                                                                onClick={() => {
                                                                    setDeleteReason('');
                                                                    setDeleteTarget({
                                                                        id: r.id,
                                                                        label: `${r.employee} on ${r.date_formatted}`,
                                                                    });
                                                                }}
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <TablePagination
                                currentPage={records.current_page}
                                lastPage={records.last_page}
                                total={records.total}
                                perPage={filters.per_page}
                                prevPageUrl={records.prev_page_url}
                                nextPageUrl={records.next_page_url}
                                label="attendance punches"
                                onPerPageChange={(pp) => navigate({ per_page: pp, page: 1 })}
                            />
                        </Card>
                    ))}

                {/* 5. MAP LOCATION VIEW */}
                {view === 'by_map_location' && (
                    <Card className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-foreground">
                                    GPS Clock-In Locations ({mapDate})
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    View geo-tagged mobile and web attendance punches for the selected date.
                                </p>
                            </div>
                            <div className="w-44">
                                <DatePicker
                                    value={mapDate}
                                    onStringChange={(ymd) => navigate({ date: ymd })}
                                />
                            </div>
                        </div>
                        {mapLocations.length === 0 ? (
                            <EmptyState
                                title="No GPS coordinates recorded"
                                description={`No geo-tagged attendance records were captured on ${mapDate}.`}
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2">Employee</th>
                                            <th className="px-3 py-2">Department</th>
                                            <th className="px-3 py-2">Clock In / Out</th>
                                            <th className="px-3 py-2">Coordinates</th>
                                            <th className="px-3 py-2 text-right">Map</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {mapLocations.map((loc) => (
                                            <tr key={loc.id} className="hover:bg-muted/30">
                                                <td className="px-3 py-2 font-medium">{loc.employee}</td>
                                                <td className="px-3 py-2">{loc.department}</td>
                                                <td className="px-3 py-2 tabular-nums">
                                                    {loc.clock_in} – {loc.clock_out || 'Active'}
                                                </td>
                                                <td className="px-3 py-2 font-mono text-[11px]">
                                                    {loc.latitude}, {loc.longitude}
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <a
                                                        href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                                    >
                                                        Open Map <ExternalLink className="h-3 w-3" />
                                                    </a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                )}

                {/* 6. TODAY OVERVIEW */}
                {view === 'today' && (
                    <Card className="overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5 text-xs">
                            <span className="font-semibold text-foreground">
                                Live Daily Roll-Call — {todayDateFormatted ?? 'Today'}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="success">Present: {todayStats.present}</Badge>
                                <Badge variant="warning">Late: {todayStats.late}</Badge>
                                <Badge variant="info">On Leave: {todayStats.on_leave}</Badge>
                                <Badge variant="danger">Absent: {todayStats.absent}</Badge>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5">Employee</th>
                                        <th className="px-4 py-2.5">Department</th>
                                        <th className="px-4 py-2.5">Designation</th>
                                        <th className="px-4 py-2.5">Status</th>
                                        <th className="px-4 py-2.5">Clock In</th>
                                        <th className="px-4 py-2.5">Clock Out</th>
                                        <th className="px-4 py-2.5">Source / Location</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {todayOverview.map((row) => (
                                        <tr key={row.user_id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5">
                                                <div className="flex items-center gap-2.5">
                                                    <Avatar className="h-7 w-7">
                                                        {row.image_url && (
                                                            <AvatarImage src={row.image_url} alt={row.name} />
                                                        )}
                                                        <AvatarFallback>{row.initials}</AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <Link
                                                            href={`/employees/${row.employee_id}`}
                                                            className="font-medium text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {row.name}
                                                        </Link>
                                                        <div className="text-[10px] text-muted-foreground">
                                                            {row.employee_code}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5">{row.department}</td>
                                            <td className="px-4 py-2.5">{row.designation}</td>
                                            <td className="px-4 py-2.5">
                                                <Badge
                                                    variant={
                                                        row.status === 'Present'
                                                            ? 'success'
                                                            : row.status === 'Late' || row.status === 'Half Day'
                                                              ? 'warning'
                                                              : row.status.startsWith('On Leave')
                                                                ? 'info'
                                                                : row.status === 'Absent'
                                                                  ? 'danger'
                                                                  : 'secondary'
                                                    }
                                                >
                                                    {row.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-2.5 tabular-nums">{row.clock_in}</td>
                                            <td className="px-4 py-2.5 tabular-nums">{row.clock_out}</td>
                                            <td className="px-4 py-2.5 capitalize">
                                                {row.source !== '-' ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        {row.is_biometric && (
                                                            <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                                                        )}
                                                        {formatSourceLabel(row.source, row.is_biometric)} •{' '}
                                                        {row.working_from}
                                                    </span>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}

                {/* 7. RICH AUDIT LOGS VIEW (22,772+ Biometric & Manual Audit Records with Field Diffs) */}
                {view === 'audit_logs' && auditLogs && (
                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5">Employee</th>
                                        <th className="px-4 py-2.5">Attendance Date</th>
                                        <th className="px-4 py-2.5">Action</th>
                                        <th className="px-4 py-2.5">Source / Device SN</th>
                                        <th className="px-4 py-2.5">Field Changes</th>
                                        <th className="px-4 py-2.5">Reason</th>
                                        <th className="px-4 py-2.5">Performed By / Logged At</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {auditLogs.data.map((log) => (
                                        <tr key={log.id} className="hover:bg-muted/30 align-top">
                                            <td className="px-4 py-2.5">
                                                <div className="flex items-center gap-2">
                                                    <Avatar className="h-6 w-6">
                                                        {log.employee_image && (
                                                            <AvatarImage
                                                                src={log.employee_image}
                                                                alt={log.employee}
                                                            />
                                                        )}
                                                        <AvatarFallback className="text-[9px]">
                                                            {log.employee_initials}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <div className="font-medium text-foreground">
                                                            {log.employee}
                                                        </div>
                                                        <div className="text-[10px] text-muted-foreground">
                                                            {log.employee_code} • {log.department}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                {log.attendance_date ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openDayDetail(log.user_id, log.attendance_date!)
                                                        }
                                                        className="font-medium text-primary hover:underline cursor-pointer"
                                                    >
                                                        {log.attendance_date_label}
                                                    </button>
                                                ) : (
                                                    <span>{log.attendance_date_label}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <Badge
                                                    variant={
                                                        log.action === 'created'
                                                            ? 'success'
                                                            : log.action === 'deleted'
                                                              ? 'danger'
                                                              : 'info'
                                                    }
                                                    className="capitalize"
                                                >
                                                    {log.action.replace('_', ' ')}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1 font-medium">
                                                    {log.source === 'biometric' && (
                                                        <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                                                    )}
                                                    <span>{formatSourceLabel(log.source)}</span>
                                                </div>
                                                {log.device_sn && (
                                                    <div className="text-[10px] font-mono text-muted-foreground">
                                                        SN: {log.device_sn}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 min-w-[210px]">
                                                {log.changes && log.changes.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {log.changes.map((c, idx) => (
                                                            <div
                                                                key={`${c.field}-${idx}`}
                                                                className="flex flex-wrap items-center gap-1 text-[11px]"
                                                            >
                                                                <span className="font-semibold text-foreground">
                                                                    {c.field}:
                                                                </span>
                                                                <span className="rounded bg-rose-500/10 px-1 text-rose-700 dark:text-rose-300">
                                                                    {c.old}
                                                                </span>
                                                                <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
                                                                <span className="rounded bg-emerald-500/10 px-1 text-emerald-700 dark:text-emerald-300">
                                                                    {c.new}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground text-[11px]">
                                                        {log.action === 'created' ? 'Initial punch created' : '—'}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 max-w-[220px] text-muted-foreground">
                                                {log.reason}
                                            </td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <div className="font-medium text-foreground">{log.performed_by}</div>
                                                <div className="text-[10px] text-muted-foreground">
                                                    {log.created_at}
                                                    {log.ip_address ? ` • ${log.ip_address}` : ''}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <TablePagination
                            currentPage={auditLogs.current_page}
                            lastPage={auditLogs.last_page}
                            total={auditLogs.total}
                            perPage={filters.per_page}
                            prevPageUrl={auditLogs.prev_page_url}
                            nextPageUrl={auditLogs.next_page_url}
                            label="audit log entries"
                            onPerPageChange={(pp) => navigate({ per_page: pp, page: 1 })}
                        />
                    </Card>
                )}
            </div>

            {/* 1. MARK / EDIT ATTENDANCE DRAWER */}
            <ActionDrawer
                open={markOpen}
                onOpenChange={setMarkOpen}
                title={editingId ? 'Edit Attendance Record' : 'Mark Attendance'}
                description="Times are recorded in company timezone (Asia/Karachi PKT) and stored with full audit logging."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setMarkOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="attendance-mark-form" disabled={markForm.processing}>
                            {markForm.processing
                                ? 'Saving...'
                                : editingId
                                  ? 'Update Attendance'
                                  : 'Save Attendance'}
                        </Button>
                    </>
                }
            >
                <form id="attendance-mark-form" onSubmit={submitMark} className="space-y-4">
                    {!editingId && (
                        <div className="space-y-1.5">
                            <Label required>Employee</Label>
                            <Combobox
                                value={markForm.data.user_id}
                                invalid={Boolean(markForm.errors.user_id)}
                                onValueChange={(v) => markForm.setData('user_id', v)}
                                options={options.employees.map((emp) => ({
                                    value: String(emp.id),
                                    label: emp.name,
                                    sublabel: emp.code,
                                    avatar: emp.image_url,
                                    initials: emp.initials,
                                }))}
                                placeholder="Choose employee..."
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Date</Label>
                            <DatePicker
                                value={markForm.data.date}
                                invalid={Boolean(markForm.errors.date)}
                                onStringChange={(ymd) => markForm.setData('date', ymd)}
                            />
                            {markForm.errors.date && (
                                <p className="text-[11px] text-destructive">{markForm.errors.date}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label>Employee Shift</Label>
                            <Select
                                value={markForm.data.shift_id || 'auto'}
                                onValueChange={(v) => markForm.setData('shift_id', v === 'auto' ? '' : v)}
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Auto / Default Shift" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="auto">Auto / Default Shift</SelectItem>
                                    {options.shifts.map((s) => (
                                        <SelectItem key={s.id} value={String(s.id)}>
                                            {s.name} ({s.office_start_time.slice(0, 5)} – {s.office_end_time.slice(0, 5)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Clock In (PKT)</Label>
                            <Input
                                type="time"
                                value={markForm.data.clock_in_time}
                                onChange={(e) => markForm.setData('clock_in_time', e.target.value)}
                                className="h-8 text-xs"
                            />
                            {markForm.errors.clock_in_time && (
                                <p className="text-[11px] text-destructive">{markForm.errors.clock_in_time}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label>Clock Out (PKT)</Label>
                            <Input
                                type="time"
                                value={markForm.data.clock_out_time}
                                onChange={(e) => markForm.setData('clock_out_time', e.target.value)}
                                className="h-8 text-xs"
                            />
                            {markForm.errors.clock_out_time && (
                                <p className="text-[11px] text-destructive">{markForm.errors.clock_out_time}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Working From</Label>
                        <Select
                            value={markForm.data.working_from}
                            onValueChange={(v) => markForm.setData('working_from', v)}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="office">Office</SelectItem>
                                <SelectItem value="home">Work From Home</SelectItem>
                                <SelectItem value="other">Client Site / Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2 rounded-md border border-border bg-card p-3 text-xs">
                        {!editingId && (
                            <label className="flex items-center gap-2 cursor-pointer">
                                <Checkbox
                                    checked={markForm.data.auto_detect_flags}
                                    onCheckedChange={(c) => markForm.setData('auto_detect_flags', Boolean(c))}
                                />
                                <span>Auto-calculate Late / Half-Day from shift grace rules</span>
                            </label>
                        )}

                        {!markForm.data.auto_detect_flags && (
                            <div className="flex flex-wrap gap-4 pt-1">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={markForm.data.late}
                                        onCheckedChange={(c) => markForm.setData('late', Boolean(c))}
                                    />
                                    <span>Mark as Late</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={markForm.data.half_day}
                                        onCheckedChange={(c) => markForm.setData('half_day', Boolean(c))}
                                    />
                                    <span>Mark as Half Day</span>
                                </label>
                            </div>
                        )}

                        {!editingId && (
                            <label className="flex items-center gap-2 pt-1 cursor-pointer text-amber-700 dark:text-amber-400">
                                <Checkbox
                                    checked={markForm.data.overwrite_attendance}
                                    onCheckedChange={(c) =>
                                        markForm.setData('overwrite_attendance', Boolean(c))
                                    }
                                />
                                <span>Overwrite existing attendance on this date</span>
                            </label>
                        )}
                    </div>

                    {editingId && (
                        <div className="space-y-1.5">
                            <Label>Adjustment Reason (Recorded in Audit Log)</Label>
                            <Textarea
                                rows={2}
                                value={markForm.data.edit_reason}
                                onChange={(e) => markForm.setData('edit_reason', e.target.value)}
                                placeholder="e.g., Forgot biometric clock-out punch, verified by manager..."
                            />
                        </div>
                    )}
                </form>
            </ActionDrawer>

            {/* 2. BULK MARK DRAWER (Exact Pms-badarexpo Parity: By Date Range or By Entire Month, Attendance or Leave) */}
            <ActionDrawer
                open={bulkOpen}
                onOpenChange={setBulkOpen}
                title="Bulk Mark Attendance / Leave"
                description="Automatically skips public holidays, pre-joining dates, and weekly rest days."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setBulkOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="attendance-bulk-form"
                            disabled={bulkForm.processing || bulkForm.data.user_ids.length === 0}
                        >
                            {bulkForm.processing ? 'Applying...' : 'Apply Bulk Mark'}
                        </Button>
                    </>
                }
            >
                <form id="attendance-bulk-form" onSubmit={submitBulk} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Mark Records As</Label>
                            <Select
                                value={bulkForm.data.mark_as}
                                onValueChange={(v) =>
                                    bulkForm.setData('mark_as', v as 'attendance' | 'leave')
                                }
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="attendance">Attendance (Present)</SelectItem>
                                    <SelectItem value="leave">Approved Leave</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Mark Period By</Label>
                            <Select
                                value={bulkForm.data.mark_by}
                                onValueChange={(v) =>
                                    bulkForm.setData('mark_by', v as 'date_range' | 'month')
                                }
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="date_range">Date Range</SelectItem>
                                    <SelectItem value="month">Entire Month</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label required>
                                Employees ({bulkForm.data.user_ids.length} of {options.employees.length} selected)
                            </Label>
                            <button
                                type="button"
                                onClick={selectAllBulkUsers}
                                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                            >
                                {bulkForm.data.user_ids.length === options.employees.length
                                    ? 'Deselect All'
                                    : 'Select All'}
                            </button>
                        </div>
                        <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-md border border-border bg-card p-2.5 text-xs">
                            {options.employees.map((emp) => (
                                <label key={emp.id} className="flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={bulkForm.data.user_ids.includes(emp.id)}
                                        onCheckedChange={() => toggleBulkUser(emp.id)}
                                    />
                                    <span className="truncate font-medium">{emp.name}</span>
                                    {emp.code && (
                                        <span className="text-[10px] text-muted-foreground">({emp.code})</span>
                                    )}
                                </label>
                            ))}
                        </div>
                    </div>

                    {bulkForm.data.mark_by === 'month' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Month</Label>
                                <Select
                                    value={String(bulkForm.data.month)}
                                    onValueChange={(v) => bulkForm.setData('month', Number(v))}
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MONTHS.map((m, idx) => (
                                            <SelectItem key={m} value={String(idx + 1)}>
                                                {m}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Year</Label>
                                <Select
                                    value={String(bulkForm.data.year)}
                                    onValueChange={(v) => bulkForm.setData('year', Number(v))}
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {yearOptions.map((y) => (
                                            <SelectItem key={y} value={String(y)}>
                                                {y}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label required>Start Date</Label>
                                <DatePicker
                                    value={bulkForm.data.start_date}
                                    onStringChange={(ymd) => bulkForm.setData('start_date', ymd)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label required>End Date</Label>
                                <DatePicker
                                    value={bulkForm.data.end_date}
                                    onStringChange={(ymd) => bulkForm.setData('end_date', ymd)}
                                />
                            </div>
                        </div>
                    )}

                    {bulkForm.data.mark_as === 'leave' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Leave Type</Label>
                                <Select
                                    value={bulkForm.data.leave_type_id}
                                    onValueChange={(v) => bulkForm.setData('leave_type_id', v)}
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {options.leaveTypes.map((lt) => (
                                            <SelectItem key={lt.id} value={String(lt.id)}>
                                                {lt.type_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Duration</Label>
                                <Select
                                    value={bulkForm.data.leave_duration}
                                    onValueChange={(v) =>
                                        bulkForm.setData('leave_duration', v as 'single' | 'half day')
                                    }
                                >
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="single">Full Day</SelectItem>
                                        <SelectItem value="half day">Half Day</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label required>Clock In (PKT)</Label>
                                    <Input
                                        type="time"
                                        value={bulkForm.data.clock_in_time}
                                        onChange={(e) => bulkForm.setData('clock_in_time', e.target.value)}
                                        className="h-8 text-xs"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Clock Out (PKT)</Label>
                                    <Input
                                        type="time"
                                        value={bulkForm.data.clock_out_time}
                                        onChange={(e) => bulkForm.setData('clock_out_time', e.target.value)}
                                        className="h-8 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={bulkForm.data.late}
                                        onCheckedChange={(c) => bulkForm.setData('late', Boolean(c))}
                                    />
                                    <span>Late</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={bulkForm.data.half_day}
                                        onCheckedChange={(c) => bulkForm.setData('half_day', Boolean(c))}
                                    />
                                    <span>Half Day</span>
                                </label>
                            </div>
                        </>
                    )}

                    <label className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 cursor-pointer">
                        <Checkbox
                            checked={bulkForm.data.overwrite_attendance}
                            onCheckedChange={(c) => bulkForm.setData('overwrite_attendance', Boolean(c))}
                        />
                        <span>Overwrite existing attendance/leave records in selected period</span>
                    </label>
                </form>
            </ActionDrawer>

            {/* 3. IMPORT CSV DRAWER */}
            <ActionDrawer
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import Attendance CSV"
                description="Bulk upload attendance punches using employee email and Asia/Karachi local times."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setImportOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="attendance-import-form"
                            disabled={importForm.processing || !importForm.data.file}
                        >
                            {importForm.processing ? 'Importing...' : 'Import CSV'}
                        </Button>
                    </>
                }
            >
                <form id="attendance-import-form" onSubmit={submitImport} className="space-y-4">
                    <Card className="p-3 text-xs space-y-2">
                        <p className="text-muted-foreground">
                            Expected CSV columns:{' '}
                            <code className="text-foreground">
                                employee_email,date,clock_in,clock_out,working_from,late,half_day
                            </code>
                        </p>
                        <a
                            href="/attendance/import-template"
                            className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                        >
                            <Download className="h-3.5 w-3.5" /> Download Sample CSV Template
                        </a>
                    </Card>
                    <div className="space-y-1.5">
                        <Label required>CSV File</Label>
                        <Input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={(e) => importForm.setData('file', e.target.files?.[0] ?? null)}
                            className="text-xs"
                        />
                    </div>
                </form>
            </ActionDrawer>

            {/* 4. DAY DETAIL & BIOMETRIC PUNCH AUDIT DRAWER (Exact Pms-badarexpo show.blade.php Parity) */}
            <ActionDrawer
                open={detailOpen}
                onOpenChange={setDetailOpen}
                title="Attendance Punch & Audit Details"
                description={dayDetail ? `${dayDetail.date_formatted} • Total: ${dayDetail.total_hours}` : undefined}
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setDetailOpen(false)}>
                            Close
                        </Button>
                        {dayDetail && (!can || can.add) && dayDetail.can_add_more && (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                    setDetailOpen(false);
                                    openMarkDrawer(dayDetail.user_id, dayDetail.date);
                                }}
                            >
                                <Plus className="h-3.5 w-3.5" /> Add Another Punch
                            </Button>
                        )}
                    </>
                }
            >
                {detailLoading ? (
                    <p className="text-xs text-muted-foreground">Loading attendance activity...</p>
                ) : dayDetail ? (
                    <div className="space-y-4 text-xs">
                        {/* Employee Header Card */}
                        <Card className="p-3.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Avatar className="h-9 w-9">
                                    {dayDetail.employee_image && (
                                        <AvatarImage
                                            src={dayDetail.employee_image}
                                            alt={dayDetail.employee}
                                        />
                                    )}
                                    <AvatarFallback>{dayDetail.employee_initials}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-sm font-semibold truncate">
                                            {dayDetail.employee}
                                        </span>
                                        {dayDetail.employee_profile_id && (
                                            <Link
                                                href={`/employees/${dayDetail.employee_profile_id}`}
                                                className="text-muted-foreground hover:text-primary"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                            </Link>
                                        )}
                                    </div>
                                    <div className="text-muted-foreground truncate">
                                        {dayDetail.employee_code} • {dayDetail.designation} •{' '}
                                        {dayDetail.department}
                                    </div>
                                </div>
                            </div>
                            <Badge variant="secondary" className="text-xs tabular-nums shrink-0">
                                {dayDetail.total_hours}
                            </Badge>
                        </Card>

                        {/* Punch Entries */}
                        <div className="space-y-2.5">
                            <h4 className="font-semibold text-foreground">
                                Recorded Punches ({dayDetail.entries.length})
                            </h4>
                            {dayDetail.entries.map((entry) => (
                                <Card key={entry.id} className="p-3.5 space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span
                                                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-foreground border border-border"
                                                >
                                                    <span
                                                        className="h-2 w-2 rounded-full"
                                                        style={{ backgroundColor: entry.shift_color }}
                                                    />
                                                    {entry.shift}
                                                </span>
                                                {entry.late && <Badge variant="warning">Late</Badge>}
                                                {entry.half_day && <Badge variant="danger">Half Day</Badge>}
                                                {!entry.late && !entry.half_day && (
                                                    <Badge variant="success">On-Time</Badge>
                                                )}
                                            </div>
                                        </div>

                                        <div className="inline-flex items-center gap-1">
                                            {entry.can_edit && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-7 text-xs"
                                                    onClick={() => openEditDrawer(entry)}
                                                >
                                                    <Pencil className="h-3 w-3" /> Edit
                                                </Button>
                                            )}
                                            {entry.can_delete && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-7 text-xs text-destructive"
                                                    onClick={() => {
                                                        setDeleteReason('');
                                                        setDeleteTarget({
                                                            id: entry.id,
                                                            label: `${dayDetail.employee} on ${dayDetail.date_formatted}`,
                                                        });
                                                    }}
                                                >
                                                    <Trash2 className="h-3 w-3" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5 rounded-md bg-muted/40 p-2.5">
                                        <div>
                                            <div className="text-[10px] uppercase text-muted-foreground">
                                                Clock In (PKT)
                                            </div>
                                            <div className="mt-0.5 font-semibold tabular-nums text-foreground">
                                                {entry.clock_in_label}
                                            </div>
                                            {entry.clock_in_ip && (
                                                <div className="text-[10px] font-mono text-muted-foreground">
                                                    {entry.clock_in_ip}
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="text-[10px] uppercase text-muted-foreground">
                                                Clock Out (PKT)
                                            </div>
                                            <div
                                                className={`mt-0.5 font-semibold tabular-nums ${
                                                    entry.not_clocked_out
                                                        ? 'text-amber-600 dark:text-amber-400'
                                                        : 'text-foreground'
                                                }`}
                                            >
                                                {entry.clock_out_label}
                                            </div>
                                            {entry.clock_out_ip && (
                                                <div className="text-[10px] font-mono text-muted-foreground">
                                                    {entry.clock_out_ip}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                        <span className="inline-flex items-center gap-1 capitalize">
                                            {entry.is_biometric && (
                                                <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                                            )}
                                            Source: {formatSourceLabel(entry.source, entry.is_biometric)} •{' '}
                                            Location: {entry.working_from}
                                        </span>
                                        <span className="font-medium text-foreground">
                                            Duration: {entry.duration}
                                        </span>
                                    </div>

                                    {entry.latitude !== null && entry.longitude !== null && (
                                        <a
                                            href={`https://www.google.com/maps?q=${entry.latitude},${entry.longitude}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                                        >
                                            <MapPin className="h-3 w-3" /> Show GPS Location on Map
                                        </a>
                                    )}

                                    {entry.edit_reason && (
                                        <div className="rounded border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-[11px]">
                                            <span className="font-semibold">Adjustment Note:</span>{' '}
                                            {entry.edit_reason}
                                        </div>
                                    )}
                                </Card>
                            ))}
                        </div>

                        {/* Biometric & Manual Audit History */}
                        {dayDetail.audit_logs.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="font-semibold text-foreground">
                                    Audit &amp; Biometric Sync Trail ({dayDetail.audit_logs.length})
                                </h4>
                                <div className="space-y-1.5">
                                    {dayDetail.audit_logs.map((log) => (
                                        <div
                                            key={log.id}
                                            className="rounded-md border border-border bg-card p-2.5 space-y-1 text-[11px]"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5">
                                                    <Badge
                                                        variant={
                                                            log.action === 'created'
                                                                ? 'success'
                                                                : log.action === 'deleted'
                                                                  ? 'danger'
                                                                  : 'info'
                                                        }
                                                        className="capitalize text-[10px]"
                                                    >
                                                        {log.action}
                                                    </Badge>
                                                    <span className="font-medium text-foreground">
                                                        {log.performed_by}
                                                    </span>
                                                    {log.device_sn && (
                                                        <span className="font-mono text-[10px] text-muted-foreground">
                                                            (SN: {log.device_sn})
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[10px] text-muted-foreground">
                                                    {log.created_at}
                                                </span>
                                            </div>
                                            {log.changes && log.changes.length > 0 && (
                                                <div className="space-y-0.5 pt-0.5">
                                                    {log.changes.map((c, i) => (
                                                        <div
                                                            key={`${c.field}-${i}`}
                                                            className="flex flex-wrap items-center gap-1 text-[10px]"
                                                        >
                                                            <span className="font-semibold">{c.field}:</span>
                                                            <span className="text-rose-600">{c.old}</span>
                                                            <ArrowRight className="h-2.5 w-2.5" />
                                                            <span className="text-emerald-600">{c.new}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            {log.reason && log.reason !== '—' && (
                                                <div className="text-muted-foreground">{log.reason}</div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                ) : null}
            </ActionDrawer>

            {/* 5. DELETE CONFIRMATION DIALOG */}
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(o) => !o && setDeleteTarget(null)}
                title="Delete attendance record?"
                description={
                    deleteTarget
                        ? `Remove attendance punch for ${deleteTarget.label}? This action is permanently recorded in the audit log.`
                        : ''
                }
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={confirmDelete}
            >
                <Textarea
                    rows={2}
                    placeholder="Reason for deletion (optional)..."
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                />
            </ConfirmDialog>
        </AppLayout>
    );
}
