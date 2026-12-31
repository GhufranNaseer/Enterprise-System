import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    Check,
    Clock,
    Download,
    FileText,
    History,
    MapPin,
    Pencil,
    Plus,
    RotateCcw,
    Star,
    Trash2,
    Upload,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { PageHeader } from '@/components/erp/PageHeader';
import { TablePagination } from '@/components/erp/TablePagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AppLayout } from '@/Layouts/AppLayout';

type ViewMode = 'summary' | 'by_member' | 'by_hour' | 'list' | 'by_map_location' | 'today' | 'audit_logs';

interface DayCell {
    status: 'present' | 'late' | 'half_day' | 'leave' | 'holiday' | 'day_off' | 'absent' | 'future' | 'before_joining';
    attendance_id?: number;
    count?: number;
    clock_in?: string;
    clock_out?: string;
    working_from?: string;
    late?: boolean;
    half_day?: boolean;
    shift_id?: number | null;
    occasion?: string;
}

interface SummaryRow {
    user_id: number;
    employee_id: number;
    name: string;
    department: string;
    designation: string;
    days: Record<number, DayCell>;
    totals: {
        present: number;
        late: number;
        half_day: number;
        leave: number;
        holiday: number;
        day_off: number;
        absent: number;
    };
}

interface HourRow {
    user_id: number;
    employee_id: number;
    name: string;
    department: string;
    days: Record<number, { hours: string; minutes: number; status: string }>;
    total_minutes: number;
    total_hours_formatted: string;
}

interface ByMemberData {
    user_id: number;
    name: string;
    department: string;
    designation: string;
    totals: {
        present: number;
        late: number;
        half_day: number;
        leave: number;
        holiday: number;
        day_off: number;
        absent: number;
    };
    entries: Array<{
        day: number;
        date: string;
        date_formatted: string;
        status: string;
        occasion?: string | null;
        clock_in: string;
        clock_out: string;
        working_from: string;
        hours: string;
        attendance_id: number | null;
    }>;
}

interface MapLocationRow {
    id: number;
    user_id: number;
    employee: string;
    department: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    latitude: number;
    longitude: number;
    late: boolean;
    half_day: boolean;
}

interface AuditLogRow {
    id: number;
    attendance_id: number | null;
    employee: string;
    performed_by: string;
    action: string;
    source: string;
    reason: string;
    created_at: string;
}

interface AttendanceRecord {
    id: number;
    user_id: number;
    employee: string;
    shift_id: number | null;
    shift: string;
    date: string;
    date_formatted: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    source: string;
    late: boolean;
    half_day: boolean;
    edit_reason?: string;
}

interface TodayRow {
    user_id: number;
    name: string;
    department: string;
    designation: string;
    status: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
}

interface DayDetail {
    employee: string;
    department: string;
    date: string;
    date_formatted: string;
    total_hours: string;
    entries: Array<{
        id: number;
        shift_id: number | null;
        shift: string;
        clock_in: string;
        clock_out: string;
        working_from: string;
        source: string;
        late: boolean;
        half_day: boolean;
        edit_reason: string;
        duration: string;
    }>;
    audit_logs: Array<{
        id: number;
        action: string;
        performed_by: string;
        reason: string;
        created_at: string;
    }>;
}

interface Props {
    view: ViewMode;
    month: number;
    year: number;
    daysInMonth: number;
    summaryRows: SummaryRow[];
    hourRows: HourRow[];
    byMemberData: ByMemberData | null;
    mapLocations: MapLocationRow[];
    mapDate: string;
    auditLogs: {
        data: AuditLogRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    } | null;
    records: {
        data: AttendanceRecord[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    todayOverview: TodayRow[];
    todayStats: {
        total_employees: number;
        present: number;
        late: number;
        half_day: number;
        on_leave: number;
        absent: number;
    };
    stats: {
        total: number;
        late: number;
        half_day: number;
        latest_date: string;
    };
    policyNotice?: {
        shift_label: string;
        late_mark_duration: number;
        halfday_mark_time: string | null;
        clockin_in_day: number;
    } | null;
    filters: {
        search: string;
        flag: string;
        date: string;
        per_page: number;
        department_id: number | null;
        designation_id: number | null;
        employee_id: number | null;
    };
    options: {
        employees: Array<{ id: number; name: string; department_id: number | null }>;
        departments: Array<{ id: number; name: string }>;
        designations: Array<{ id: number; name: string }>;
        shifts: Array<{ id: number; name: string; office_start_time: string; office_end_time: string }>;
        leaveTypes: Array<{ id: number; type_name: string }>;
    };
    can?: {
        view_scope: string;
        add: boolean;
        edit: boolean;
        delete: boolean;
        view_logs: boolean;
    };
}

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export default function Index({
    view,
    month,
    year,
    daysInMonth,
    summaryRows,
    hourRows,
    byMemberData,
    mapLocations,
    mapDate,
    auditLogs,
    records,
    todayOverview,
    todayStats,
    stats,
    policyNotice,
    filters,
    options,
    can,
}: Props) {
    const [markOpen, setMarkOpen] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

    const markForm = useForm({
        user_id: options.employees[0]?.id ? String(options.employees[0].id) : '',
        shift_id: options.shifts[0]?.id ? String(options.shifts[0].id) : '',
        date: new Date().toISOString().slice(0, 10),
        clock_in_time: '09:00',
        clock_out_time: '18:00',
        working_from: 'office',
        late: false,
        half_day: false,
        overwrite_attendance: false,
        edit_reason: '',
    });

    const bulkForm = useForm({
        user_ids: [] as number[],
        mark_as: 'attendance' as 'attendance' | 'leave',
        leave_type_id: options.leaveTypes[0]?.id ? String(options.leaveTypes[0].id) : '',
        leave_duration: 'full day' as 'full day' | 'half day',
        start_date: new Date().toISOString().slice(0, 10),
        end_date: new Date().toISOString().slice(0, 10),
        shift_id: options.shifts[0]?.id ? String(options.shifts[0].id) : '',
        clock_in_time: '09:00',
        clock_out_time: '18:00',
        working_from: 'office',
        late: false,
        half_day: false,
        overwrite_attendance: false,
    });

    const importForm = useForm<{ file: File | null }>({
        file: null,
    });

    const navigate = (params: Record<string, string | number | null | undefined>) => {
        router.get(
            '/attendance',
            {
                view,
                month,
                year,
                search: filters.search,
                department_id: filters.department_id ?? '',
                designation_id: filters.designation_id ?? '',
                employee_id: filters.employee_id ?? '',
                flag: filters.flag,
                date: filters.date,
                per_page: filters.per_page,
                ...params,
            },
            { preserveState: true, replace: true },
        );
    };

    const clearFilters = () => {
        router.get('/attendance', { view }, { preserveState: true, replace: true });
    };

    const openMarkDrawer = (presetUserId?: number, presetDate?: string) => {
        setEditingId(null);
        markForm.setData({
            user_id: presetUserId ? String(presetUserId) : (options.employees[0]?.id ? String(options.employees[0].id) : ''),
            shift_id: options.shifts[0]?.id ? String(options.shifts[0].id) : '',
            date: presetDate ?? new Date().toISOString().slice(0, 10),
            clock_in_time: '09:00',
            clock_out_time: '18:00',
            working_from: 'office',
            late: false,
            half_day: false,
            overwrite_attendance: false,
            edit_reason: '',
        });
        setMarkOpen(true);
    };

    const openEditDrawer = (rec: AttendanceRecord) => {
        setEditingId(rec.id);
        markForm.setData({
            user_id: String(rec.user_id),
            shift_id: rec.shift_id ? String(rec.shift_id) : '',
            date: rec.date,
            clock_in_time: rec.clock_in || '09:00',
            clock_out_time: rec.clock_out || '',
            working_from: rec.working_from || 'office',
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
            const res = await fetch(`/attendance/show-day?user_id=${userId}&date=${encodeURIComponent(dateStr)}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const json = (await res.json()) as DayDetail;
                setDayDetail(json);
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
                onSuccess: () => setMarkOpen(false),
            });
        } else {
            markForm.post('/attendance', {
                preserveScroll: true,
                onSuccess: () => setMarkOpen(false),
            });
        }
    };

    const submitBulk = (e: React.FormEvent) => {
        e.preventDefault();
        bulkForm.post('/attendance/bulk-mark', {
            preserveScroll: true,
            onSuccess: () => setBulkOpen(false),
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
            },
        });
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/attendance/${deleteTarget}`, {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const toggleBulkUser = (id: number) => {
        const exists = bulkForm.data.user_ids.includes(id);
        bulkForm.setData(
            'user_ids',
            exists ? bulkForm.data.user_ids.filter((u) => u !== id) : [...bulkForm.data.user_ids, id],
        );
    };

    const exportUrl = `/attendance/export?month=${month}&year=${year}&department_id=${filters.department_id ?? ''}&designation_id=${filters.designation_id ?? ''}&employee_id=${filters.employee_id ?? ''}`;

    const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const renderCellIcon = (cell: DayCell) => {
        switch (cell.status) {
            case 'present':
                return <Check className="h-3.5 w-3.5 text-emerald-600" />;
            case 'late':
                return <Clock className="h-3.5 w-3.5 text-amber-600" />;
            case 'half_day':
                return <span className="text-[10px] font-bold text-orange-600">½</span>;
            case 'leave':
                return <span className="text-[10px] font-bold text-blue-600">L</span>;
            case 'holiday':
                return <Star className="h-3.5 w-3.5 text-amber-500" />;
            case 'day_off':
                return <span className="text-[10px] font-semibold text-slate-400">OFF</span>;
            case 'absent':
                return <X className="h-3.5 w-3.5 text-rose-500" />;
            default:
                return <span className="text-[10px] text-slate-300">-</span>;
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
            <div className="space-y-5 p-6">
                <PageHeader
                    title="Attendance"
                    description="Track daily check-ins, monthly attendance grid, hours worked, and audit logs"
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <a
                                href={exportUrl}
                                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                                <Download className="h-3.5 w-3.5" />
                                Export CSV
                            </a>
                            {(!can || can.add) && (
                                <>
                                    <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                                        Import CSV
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
                                        <Users className="mr-1.5 h-3.5 w-3.5" />
                                        Bulk Mark
                                    </Button>
                                    <Button size="sm" onClick={() => openMarkDrawer()}>
                                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                                        Mark Attendance
                                    </Button>
                                </>
                            )}
                        </div>
                    }
                />

                {policyNotice && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
                        <span className="font-semibold">Shift Policy:</span>
                        <span>{policyNotice.shift_label}</span>
                        <span>• Late grace: {policyNotice.late_mark_duration} min</span>
                        {policyNotice.halfday_mark_time && <span>• Half-day after: {policyNotice.halfday_mark_time}</span>}
                        <span>• Max clock-ins/day: {policyNotice.clockin_in_day}</span>
                    </div>
                )}

                <KpiStrip
                    metrics={[
                        { label: 'Total Records', value: stats.total, delta: `Latest: ${stats.latest_date}` },
                        { label: 'Present Today', value: todayStats.present, delta: `of ${todayStats.total_employees} active`, tone: 'success' },
                        { label: 'Late Today', value: todayStats.late, delta: `${todayStats.half_day} half-day`, tone: 'warning' },
                        { label: 'On Leave / Absent', value: `${todayStats.on_leave} / ${todayStats.absent}`, tone: 'info' },
                    ]}
                />

                {/* View Tabs + Filter Bar */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => navigate({ view: tab.key })}
                                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                        view === tab.key
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {tab.icon}
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-slate-600">
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Clear Filters
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                        <Input
                            placeholder="Search employee..."
                            value={filters.search}
                            onChange={(e) => navigate({ search: e.target.value, page: 1 })}
                            className="h-8 w-full text-xs"
                        />
                        <Select
                            value={String(month)}
                            onValueChange={(v) => navigate({ month: Number(v), page: 1 })}
                        >
                            <SelectTrigger>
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
                            <SelectTrigger>
                                <SelectValue placeholder="Year" />
                            </SelectTrigger>
                            <SelectContent>
                                {[year - 1, year, year + 1].map((y) => (
                                    <SelectItem key={y} value={String(y)}>
                                        {y}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={filters.department_id ? String(filters.department_id) : 'all'}
                            onValueChange={(v) => navigate({ department_id: v === 'all' ? '' : v, page: 1 })}
                        >
                            <SelectTrigger>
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
                            <SelectTrigger>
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
                        <Select
                            value={filters.employee_id ? String(filters.employee_id) : 'all'}
                            onValueChange={(v) => navigate({ employee_id: v === 'all' ? '' : v, page: 1 })}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All Employees" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Employees</SelectItem>
                                {options.employees.map((emp) => (
                                    <SelectItem key={emp.id} value={String(emp.id)}>
                                        {emp.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={filters.flag || 'all'}
                            onValueChange={(v) => navigate({ flag: v, page: 1 })}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All Flags" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Flags</SelectItem>
                                <SelectItem value="late">Late Only</SelectItem>
                                <SelectItem value="half_day">Half Day Only</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* SUMMARY GRID */}
                {view === 'summary' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 px-4 py-2.5 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5 text-emerald-600" /> Present</span>
                            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-amber-600" /> Late</span>
                            <span className="inline-flex items-center gap-1"><span className="font-bold text-orange-600">½</span> Half Day</span>
                            <span className="inline-flex items-center gap-1"><span className="font-bold text-blue-600">L</span> Leave</span>
                            <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 text-amber-500" /> Holiday</span>
                            <span className="inline-flex items-center gap-1"><span className="font-semibold text-slate-400">OFF</span> Day Off</span>
                            <span className="inline-flex items-center gap-1"><X className="h-3.5 w-3.5 text-rose-500" /> Absent</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                                        <th className="sticky left-0 z-10 min-w-[180px] bg-slate-50 px-3 py-2.5 font-semibold">Employee</th>
                                        {dayNumbers.map((d) => (
                                            <th key={d} className="min-w-[30px] px-1 py-2.5 text-center font-medium">
                                                {d}
                                            </th>
                                        ))}
                                        <th className="px-2 py-2.5 text-center font-semibold text-emerald-700">P</th>
                                        <th className="px-2 py-2.5 text-center font-semibold text-rose-600">A</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {summaryRows.map((row) => (
                                        <tr key={row.user_id} className="hover:bg-slate-50/70">
                                            <td className="sticky left-0 z-10 bg-white px-3 py-2">
                                                <div className="font-medium text-slate-900">{row.name}</div>
                                                <div className="text-[11px] text-slate-500">{row.department}</div>
                                            </td>
                                            {dayNumbers.map((d) => {
                                                const cell = row.days[d] ?? { status: 'future' };
                                                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                                                const hasRecord = Boolean(cell.attendance_id);
                                                return (
                                                    <td key={d} className="p-0.5 text-center">
                                                        <button
                                                            type="button"
                                                            title={
                                                                cell.occasion
                                                                    ? cell.occasion
                                                                    : hasRecord
                                                                    ? `${cell.clock_in} - ${cell.clock_out || 'Active'} (${cell.working_from})`
                                                                    : `${dateStr}: ${cell.status}`
                                                            }
                                                            onClick={() => {
                                                                if (hasRecord) {
                                                                    openDayDetail(row.user_id, dateStr);
                                                                } else if (!can || can.add) {
                                                                    openMarkDrawer(row.user_id, dateStr);
                                                                }
                                                            }}
                                                            className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-slate-100"
                                                        >
                                                            {renderCellIcon(cell)}
                                                        </button>
                                                    </td>
                                                );
                                            })}
                                            <td className="px-2 py-2 text-center font-semibold text-emerald-700">{row.totals.present}</td>
                                            <td className="px-2 py-2 text-center font-semibold text-rose-600">{row.totals.absent}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* BY MEMBER */}
                {view === 'by_member' && (
                    <div className="space-y-4">
                        {byMemberData ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
                                    <div>
                                        <h3 className="text-base font-semibold text-slate-900">{byMemberData.name}</h3>
                                        <p className="text-xs text-slate-500">
                                            {byMemberData.department} • {byMemberData.designation}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2 text-xs">
                                        <Badge variant="outline">Present: {byMemberData.totals.present}</Badge>
                                        <Badge variant="outline">Late: {byMemberData.totals.late}</Badge>
                                        <Badge variant="outline">Half Day: {byMemberData.totals.half_day}</Badge>
                                        <Badge variant="outline">Leave: {byMemberData.totals.leave}</Badge>
                                        <Badge variant="outline">Holiday: {byMemberData.totals.holiday}</Badge>
                                        <Badge variant="outline">Day Off: {byMemberData.totals.day_off}</Badge>
                                        <Badge variant="outline">Absent: {byMemberData.totals.absent}</Badge>
                                    </div>
                                </div>

                                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                            <tr>
                                                <th className="px-4 py-2.5 font-semibold">Date</th>
                                                <th className="px-4 py-2.5 font-semibold">Status</th>
                                                <th className="px-4 py-2.5 font-semibold">Clock In</th>
                                                <th className="px-4 py-2.5 font-semibold">Clock Out</th>
                                                <th className="px-4 py-2.5 font-semibold">Hours</th>
                                                <th className="px-4 py-2.5 font-semibold">Working From</th>
                                                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {byMemberData.entries.map((entry) => (
                                                <tr key={entry.date} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2 font-medium text-slate-900">{entry.date_formatted}</td>
                                                    <td className="px-4 py-2 capitalize">{entry.status.replace('_', ' ')}</td>
                                                    <td className="px-4 py-2">{entry.clock_in}</td>
                                                    <td className="px-4 py-2">{entry.clock_out}</td>
                                                    <td className="px-4 py-2">{entry.hours}</td>
                                                    <td className="px-4 py-2 capitalize">{entry.working_from}</td>
                                                    <td className="px-4 py-2 text-right">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                entry.attendance_id
                                                                    ? openDayDetail(byMemberData.user_id, entry.date)
                                                                    : openMarkDrawer(byMemberData.user_id, entry.date)
                                                            }
                                                        >
                                                            {entry.attendance_id ? 'Details' : 'Mark'}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                                Select an employee to view their monthly attendance breakdown.
                            </div>
                        )}
                    </div>
                )}

                {/* BY HOUR */}
                {view === 'by_hour' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                                        <th className="sticky left-0 z-10 min-w-[180px] bg-slate-50 px-3 py-2.5 font-semibold">Employee</th>
                                        {dayNumbers.map((d) => (
                                            <th key={d} className="min-w-[42px] px-1 py-2.5 text-center font-medium">
                                                {d}
                                            </th>
                                        ))}
                                        <th className="px-3 py-2.5 text-right font-semibold">Total Hours</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {hourRows.map((row) => (
                                        <tr key={row.user_id} className="hover:bg-slate-50/70">
                                            <td className="sticky left-0 z-10 bg-white px-3 py-2">
                                                <div className="font-medium text-slate-900">{row.name}</div>
                                                <div className="text-[11px] text-slate-500">{row.department}</div>
                                            </td>
                                            {dayNumbers.map((d) => {
                                                const cell = row.days[d] ?? { hours: '-', minutes: 0, status: 'future' };
                                                return (
                                                    <td key={d} className="px-1 py-2 text-center text-[11px] text-slate-700">
                                                        {cell.hours}
                                                    </td>
                                                );
                                            })}
                                            <td className="px-3 py-2 text-right font-semibold text-slate-900">
                                                {row.total_hours_formatted}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* LIST VIEW */}
                {view === 'list' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5 font-semibold">Employee</th>
                                        <th className="px-4 py-2.5 font-semibold">Date</th>
                                        <th className="px-4 py-2.5 font-semibold">Clock In</th>
                                        <th className="px-4 py-2.5 font-semibold">Clock Out</th>
                                        <th className="px-4 py-2.5 font-semibold">Shift</th>
                                        <th className="px-4 py-2.5 font-semibold">Working From</th>
                                        <th className="px-4 py-2.5 font-semibold">Flags</th>
                                        <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {records.data.map((r) => (
                                        <tr key={r.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-2.5 font-medium text-slate-900">{r.employee}</td>
                                            <td className="px-4 py-2.5">{r.date_formatted}</td>
                                            <td className="px-4 py-2.5">{r.clock_in}</td>
                                            <td className="px-4 py-2.5">{r.clock_out || '-'}</td>
                                            <td className="px-4 py-2.5">{r.shift}</td>
                                            <td className="px-4 py-2.5 capitalize">{r.working_from}</td>
                                            <td className="px-4 py-2.5">
                                                <div className="flex gap-1">
                                                    {r.late && <Badge variant="secondary">Late</Badge>}
                                                    {r.half_day && <Badge variant="secondary">Half Day</Badge>}
                                                    {!r.late && !r.half_day && <span className="text-slate-400">Normal</span>}
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {(!can || can.edit) && (
                                                        <Button variant="ghost" size="sm" onClick={() => openEditDrawer(r)}>
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    {(!can || can.delete) && (
                                                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r.id)}>
                                                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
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
                            perPage={records.per_page}
                            links={records.links}
                            onPageChange={(page) => navigate({ page })}
                            onPerPageChange={(pp) => navigate({ per_page: pp, page: 1 })}
                        />
                    </div>
                )}

                {/* MAP LOCATION */}
                {view === 'by_map_location' && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                                Clock-in Locations ({mapDate})
                            </h3>
                            <Input
                                type="date"
                                value={mapDate}
                                onChange={(e) => navigate({ date: e.target.value })}
                                className="h-8 w-44 text-xs"
                            />
                        </div>
                        {mapLocations.length === 0 ? (
                            <p className="py-8 text-center text-xs text-slate-500">
                                No GPS coordinates recorded for {mapDate}.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                        <tr>
                                            <th className="px-3 py-2 font-semibold">Employee</th>
                                            <th className="px-3 py-2 font-semibold">Department</th>
                                            <th className="px-3 py-2 font-semibold">Clock In / Out</th>
                                            <th className="px-3 py-2 font-semibold">Coordinates</th>
                                            <th className="px-3 py-2 text-right font-semibold">Map</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {mapLocations.map((loc) => (
                                            <tr key={loc.id}>
                                                <td className="px-3 py-2 font-medium">{loc.employee}</td>
                                                <td className="px-3 py-2">{loc.department}</td>
                                                <td className="px-3 py-2">{loc.clock_in} - {loc.clock_out || 'Active'}</td>
                                                <td className="px-3 py-2 font-mono">{loc.latitude}, {loc.longitude}</td>
                                                <td className="px-3 py-2 text-right">
                                                    <a
                                                        href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-blue-600 hover:underline"
                                                    >
                                                        Open Map
                                                    </a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* TODAY OVERVIEW */}
                {view === 'today' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                <tr>
                                    <th className="px-4 py-2.5 font-semibold">Employee</th>
                                    <th className="px-4 py-2.5 font-semibold">Department</th>
                                    <th className="px-4 py-2.5 font-semibold">Designation</th>
                                    <th className="px-4 py-2.5 font-semibold">Status</th>
                                    <th className="px-4 py-2.5 font-semibold">Clock In</th>
                                    <th className="px-4 py-2.5 font-semibold">Clock Out</th>
                                    <th className="px-4 py-2.5 font-semibold">Working From</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {todayOverview.map((row) => (
                                    <tr key={row.user_id} className="hover:bg-slate-50/70">
                                        <td className="px-4 py-2.5 font-medium text-slate-900">{row.name}</td>
                                        <td className="px-4 py-2.5">{row.department}</td>
                                        <td className="px-4 py-2.5">{row.designation}</td>
                                        <td className="px-4 py-2.5">
                                            <Badge variant="outline">{row.status}</Badge>
                                        </td>
                                        <td className="px-4 py-2.5">{row.clock_in}</td>
                                        <td className="px-4 py-2.5">{row.clock_out}</td>
                                        <td className="px-4 py-2.5 capitalize">{row.working_from}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* AUDIT LOGS */}
                {view === 'audit_logs' && auditLogs && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                <tr>
                                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                                    <th className="px-4 py-2.5 font-semibold">Employee</th>
                                    <th className="px-4 py-2.5 font-semibold">Action</th>
                                    <th className="px-4 py-2.5 font-semibold">Performed By</th>
                                    <th className="px-4 py-2.5 font-semibold">Source</th>
                                    <th className="px-4 py-2.5 font-semibold">Reason</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {auditLogs.data.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70">
                                        <td className="px-4 py-2.5">{log.created_at}</td>
                                        <td className="px-4 py-2.5 font-medium">{log.employee}</td>
                                        <td className="px-4 py-2.5 capitalize">
                                            <Badge variant="outline">{log.action.replace('_', ' ')}</Badge>
                                        </td>
                                        <td className="px-4 py-2.5">{log.performed_by}</td>
                                        <td className="px-4 py-2.5 capitalize">{log.source}</td>
                                        <td className="px-4 py-2.5">{log.reason}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <TablePagination
                            currentPage={auditLogs.current_page}
                            lastPage={auditLogs.last_page}
                            total={auditLogs.total}
                            perPage={auditLogs.per_page}
                            links={auditLogs.links}
                            onPageChange={(page) => navigate({ page })}
                            onPerPageChange={(pp) => navigate({ per_page: pp, page: 1 })}
                        />
                    </div>
                )}
            </div>

            {/* MARK / EDIT DRAWER */}
            <ActionDrawer
                open={markOpen}
                onOpenChange={setMarkOpen}
                title={editingId ? 'Edit Attendance' : 'Mark Attendance'}
            >
                <form onSubmit={submitMark} className="space-y-4">
                    {!editingId && (
                        <div>
                            <Label>Employee</Label>
                            <select
                                value={markForm.data.user_id}
                                onChange={(e) => markForm.setData('user_id', e.target.value)}
                                className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                            >
                                {options.employees.map((emp) => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label>Date</Label>
                            <Input
                                type="date"
                                value={markForm.data.date}
                                onChange={(e) => markForm.setData('date', e.target.value)}
                                className="mt-1"
                            />
                            {markForm.errors.date && <p className="mt-1 text-xs text-rose-600">{markForm.errors.date}</p>}
                        </div>
                        <div>
                            <Label>Shift</Label>
                            <select
                                value={markForm.data.shift_id}
                                onChange={(e) => markForm.setData('shift_id', e.target.value)}
                                className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                            >
                                <option value="">Auto / Default</option>
                                {options.shifts.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label>Clock In</Label>
                            <Input
                                type="time"
                                value={markForm.data.clock_in_time}
                                onChange={(e) => markForm.setData('clock_in_time', e.target.value)}
                                className="mt-1"
                            />
                            {markForm.errors.clock_in_time && (
                                <p className="mt-1 text-xs text-rose-600">{markForm.errors.clock_in_time}</p>
                            )}
                        </div>
                        <div>
                            <Label>Clock Out</Label>
                            <Input
                                type="time"
                                value={markForm.data.clock_out_time}
                                onChange={(e) => markForm.setData('clock_out_time', e.target.value)}
                                className="mt-1"
                            />
                            {markForm.errors.clock_out_time && (
                                <p className="mt-1 text-xs text-rose-600">{markForm.errors.clock_out_time}</p>
                            )}
                        </div>
                    </div>
                    <div>
                        <Label>Working From</Label>
                        <select
                            value={markForm.data.working_from}
                            onChange={(e) => markForm.setData('working_from', e.target.value)}
                            className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                        >
                            <option value="office">Office</option>
                            <option value="home">Home</option>
                            <option value="other">Other</option>
                        </select>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm">
                        <label className="inline-flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={markForm.data.late}
                                onChange={(e) => markForm.setData('late', e.target.checked)}
                            />
                            Late
                        </label>
                        <label className="inline-flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={markForm.data.half_day}
                                onChange={(e) => markForm.setData('half_day', e.target.checked)}
                            />
                            Half Day
                        </label>
                        {!editingId && (
                            <label className="inline-flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={markForm.data.overwrite_attendance}
                                    onChange={(e) => markForm.setData('overwrite_attendance', e.target.checked)}
                                />
                                Overwrite existing
                            </label>
                        )}
                    </div>
                    {editingId && (
                        <div>
                            <Label>Edit Reason</Label>
                            <Input
                                value={markForm.data.edit_reason}
                                onChange={(e) => markForm.setData('edit_reason', e.target.value)}
                                placeholder="Optional reason for audit log"
                                className="mt-1"
                            />
                        </div>
                    )}
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setMarkOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={markForm.processing}>
                            {editingId ? 'Update' : 'Save Attendance'}
                        </Button>
                    </div>
                </form>
            </ActionDrawer>

            {/* BULK MARK DRAWER */}
            <ActionDrawer open={bulkOpen} onOpenChange={setBulkOpen} title="Bulk Mark Attendance / Leave">
                <form onSubmit={submitBulk} className="space-y-4">
                    <div>
                        <Label>Mark As</Label>
                        <select
                            value={bulkForm.data.mark_as}
                            onChange={(e) => bulkForm.setData('mark_as', e.target.value as 'attendance' | 'leave')}
                            className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                        >
                            <option value="attendance">Attendance</option>
                            <option value="leave">Leave</option>
                        </select>
                    </div>
                    <div>
                        <Label>Employees ({bulkForm.data.user_ids.length} selected)</Label>
                        <div className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2 text-xs">
                            {options.employees.map((emp) => (
                                <label key={emp.id} className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={bulkForm.data.user_ids.includes(emp.id)}
                                        onChange={() => toggleBulkUser(emp.id)}
                                    />
                                    {emp.name}
                                </label>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label>Start Date</Label>
                            <Input
                                type="date"
                                value={bulkForm.data.start_date}
                                onChange={(e) => bulkForm.setData('start_date', e.target.value)}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label>End Date</Label>
                            <Input
                                type="date"
                                value={bulkForm.data.end_date}
                                onChange={(e) => bulkForm.setData('end_date', e.target.value)}
                                className="mt-1"
                            />
                        </div>
                    </div>
                    {bulkForm.data.mark_as === 'leave' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label>Leave Type</Label>
                                <select
                                    value={bulkForm.data.leave_type_id}
                                    onChange={(e) => bulkForm.setData('leave_type_id', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                                >
                                    {options.leaveTypes.map((lt) => (
                                        <option key={lt.id} value={lt.id}>
                                            {lt.type_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <Label>Duration</Label>
                                <select
                                    value={bulkForm.data.leave_duration}
                                    onChange={(e) => bulkForm.setData('leave_duration', e.target.value as 'full day' | 'half day')}
                                    className="mt-1 h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
                                >
                                    <option value="full day">Full Day</option>
                                    <option value="half day">Half Day</option>
                                </select>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Clock In</Label>
                                    <Input
                                        type="time"
                                        value={bulkForm.data.clock_in_time}
                                        onChange={(e) => bulkForm.setData('clock_in_time', e.target.value)}
                                        className="mt-1"
                                    />
                                </div>
                                <div>
                                    <Label>Clock Out</Label>
                                    <Input
                                        type="time"
                                        value={bulkForm.data.clock_out_time}
                                        onChange={(e) => bulkForm.setData('clock_out_time', e.target.value)}
                                        className="mt-1"
                                    />
                                </div>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={bulkForm.data.overwrite_attendance}
                                    onChange={(e) => bulkForm.setData('overwrite_attendance', e.target.checked)}
                                />
                                Overwrite existing attendance
                            </label>
                        </>
                    )}
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={bulkForm.processing}>
                            Apply Bulk Mark
                        </Button>
                    </div>
                </form>
            </ActionDrawer>

            {/* IMPORT CSV DRAWER */}
            <ActionDrawer open={importOpen} onOpenChange={setImportOpen} title="Import Attendance CSV">
                <form onSubmit={submitImport} className="space-y-4">
                    <p className="text-xs text-slate-600">
                        Upload a CSV with columns: <code>employee_email,date,clock_in,clock_out,working_from,late,half_day</code>
                    </p>
                    <a
                        href="/attendance/import-template"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Download Sample CSV Template
                    </a>
                    <div>
                        <Label>CSV File</Label>
                        <Input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={(e) => importForm.setData('file', e.target.files?.[0] ?? null)}
                            className="mt-1"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={importForm.processing || !importForm.data.file}>
                            Import
                        </Button>
                    </div>
                </form>
            </ActionDrawer>

            {/* DAY DETAIL DRAWER */}
            <ActionDrawer open={detailOpen} onOpenChange={setDetailOpen} title="Attendance Details">
                {detailLoading ? (
                    <p className="text-xs text-slate-500">Loading...</p>
                ) : dayDetail ? (
                    <div className="space-y-4 text-xs">
                        <div>
                            <div className="text-sm font-semibold text-slate-900">{dayDetail.employee}</div>
                            <div className="text-slate-500">
                                {dayDetail.department} • {dayDetail.date_formatted} • Total: {dayDetail.total_hours}
                            </div>
                        </div>
                        <div className="space-y-2">
                            {dayDetail.entries.map((entry) => (
                                <div key={entry.id} className="rounded-lg border border-slate-200 p-3">
                                    <div className="flex items-center justify-between font-medium text-slate-900">
                                        <span>{entry.clock_in} - {entry.clock_out || 'Active'}</span>
                                        <span>{entry.duration}</span>
                                    </div>
                                    <div className="mt-1 text-slate-500">
                                        Shift: {entry.shift} • From: {entry.working_from} • Source: {entry.source}
                                    </div>
                                </div>
                            ))}
                        </div>
                        {dayDetail.audit_logs.length > 0 && (
                            <div>
                                <h4 className="mb-1.5 font-semibold text-slate-800">Audit History</h4>
                                <div className="space-y-1">
                                    {dayDetail.audit_logs.map((log) => (
                                        <div key={log.id} className="rounded bg-slate-50 p-2 text-[11px]">
                                            <span className="font-medium capitalize">{log.action}</span> by {log.performed_by} ({log.created_at})
                                            {log.reason !== '-' && <div className="text-slate-500">Reason: {log.reason}</div>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                ) : null}
            </ActionDrawer>

            {/* DELETE CONFIRMATION */}
            {deleteTarget !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-lg">
                        <h3 className="text-sm font-semibold text-slate-900">Delete Attendance Record</h3>
                        <p className="mt-1 text-xs text-slate-600">
                            Are you sure you want to delete this attendance record? This action will be logged.
                        </p>
                        <div className="mt-4 flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
                                Cancel
                            </Button>
                            <Button variant="destructive" size="sm" onClick={confirmDelete}>
                                Delete
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
