import { Head, Link, router } from '@inertiajs/react';
import {
    Copy,
    Download,
    LogIn,
    LogOut,
    Plus,
    QrCode,
    Settings2,
    ShieldCheck,
    Upload,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { PageHeader } from '@/components/erp/PageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/Layouts/AppLayout';
import {
    AttendanceDayDetailDrawer,
    AttendanceMarkAndBulkDrawers,
    type EditablePunch,
} from './components/AttendanceDrawers';
import { AttendanceFilterBar } from './components/AttendanceFilterBar';
import { AttendanceListAndLogs } from './components/AttendanceListAndLogs';
import { AttendanceSecondaryViews } from './components/AttendanceSecondaryViews';
import { AttendanceSummaryGrid } from './components/AttendanceSummaryGrid';
import { MONTHS, type AttendancePageProps, type DayDetail, type DayHeader } from './types';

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
    qrCodeEnabled = false,
    filters,
    options,
    can,
}: AttendancePageProps & { qrCodeEnabled?: boolean }) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [qrOpen, setQrOpen] = useState(false);
    const [markOpen, setMarkOpen] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [editingPunch, setEditingPunch] = useState<EditablePunch | null>(null);
    const [markPreset, setMarkPreset] = useState<{ userId?: number; date?: string } | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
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

    const navigate = (params: Record<string, string | number | boolean | null | undefined>) => {
        const nextReporting =
            params.reporting_team !== undefined ? Boolean(params.reporting_team) : Boolean(filters.reporting_team);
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
            { preserveState: true, preserveScroll: true, replace: true, only: ['view', 'month', 'year', 'daysInMonth', 'dayHeaders', 'summaryRows', 'hourRows', 'byMemberData', 'mapLocations', 'mapDate', 'auditLogs', 'records', 'todayOverview', 'todayDateFormatted', 'todayStats', 'stats', 'filters'] },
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
        router.get('/attendance', { view, month, year }, { preserveState: true, preserveScroll: true, replace: true, only: ['view', 'month', 'year', 'daysInMonth', 'dayHeaders', 'summaryRows', 'hourRows', 'byMemberData', 'mapLocations', 'mapDate', 'auditLogs', 'records', 'todayOverview', 'todayDateFormatted', 'todayStats', 'stats', 'filters'] });
    };

    const openMarkDrawer = (userId?: number, date?: string) => {
        setEditingPunch(null);
        setMarkPreset({ userId, date });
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
                setDayDetail((await res.json()) as DayDetail);
            } else {
                toast.error('Unable to load day details.');
                setDetailOpen(false);
            }
        } finally {
            setDetailLoading(false);
        }
    };

    const exportUrl = useMemo(() => {
        const params = new URLSearchParams({ month: String(month), year: String(year) });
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
        const base = Math.max(new Date().getFullYear(), year);
        return [base + 1, base, base - 1, base - 2, base - 3, base - 4];
    }, [year]);

    const canAdd = Boolean(!can || can.add);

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
                        {qrCodeEnabled && (
                            <Button size="sm" variant="outline" onClick={() => setQrOpen(true)}>
                                <QrCode className="h-3.5 w-3.5" /> QR Clock-In
                            </Button>
                        )}
                        {selfClock?.enabled && (
                            <>
                                {selfClock.can_clock_in && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                                        onClick={() => router.post('/attendance/clock-in', { working_from: 'office' })}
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
                        {canAdd && (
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
                                <ShieldCheck className="h-3.5 w-3.5" /> Active Shift Policy:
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
                                    • Deductions: <strong className="text-foreground">{policyNotice.late_mark_count_deduction} Lates = 1d</strong>,{' '}
                                    <strong className="text-foreground">{policyNotice.half_day_count_deduction ?? 2} Half-Days = 1d</strong>
                                </span>
                            )}
                        </div>
                        <span className="text-[11px] text-muted-foreground">Timezone: {policyNotice.timezone ?? 'Asia/Karachi'}</span>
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

                <AttendanceFilterBar
                    view={view}
                    month={month}
                    year={year}
                    yearOptions={yearOptions}
                    search={search}
                    onSearchChange={setSearch}
                    filters={filters}
                    options={options}
                    reportingTeamCount={reportingTeamCount}
                    canViewLogs={Boolean(!can || can.view_logs)}
                    hasActiveFilters={hasActiveFilters}
                    onNavigate={navigate}
                    onClearFilters={clearFilters}
                />

                {(view === 'summary' || view === 'by_hour') && (
                    <AttendanceSummaryGrid
                        mode={view}
                        month={month}
                        year={year}
                        headers={resolvedHeaders}
                        summaryRows={summaryRows}
                        hourRows={hourRows}
                        canAdd={canAdd}
                        hasActiveFilters={hasActiveFilters}
                        onClearFilters={clearFilters}
                        onOpenDayDetail={openDayDetail}
                        onOpenMark={openMarkDrawer}
                    />
                )}

                {(view === 'by_member' || view === 'by_map_location' || view === 'today') && (
                    <AttendanceSecondaryViews
                        view={view}
                        byMemberData={byMemberData}
                        mapLocations={mapLocations}
                        mapDate={mapDate}
                        todayOverview={todayOverview}
                        todayDateFormatted={todayDateFormatted}
                        todayStats={todayStats}
                        canAdd={canAdd}
                        onMapDateChange={(ymd) => navigate({ date: ymd })}
                        onOpenDayDetail={openDayDetail}
                        onOpenMark={openMarkDrawer}
                    />
                )}

                {(view === 'list' || view === 'audit_logs') && (
                    <AttendanceListAndLogs
                        view={view}
                        records={records}
                        auditLogs={auditLogs}
                        perPage={filters.per_page}
                        hasActiveFilters={hasActiveFilters}
                        onClearFilters={clearFilters}
                        onOpenDayDetail={openDayDetail}
                        onOpenEdit={(rec) => {
                            setEditingPunch(rec);
                            setMarkOpen(true);
                        }}
                        onRequestDelete={(target) => {
                            setDeleteReason('');
                            setDeleteTarget(target);
                        }}
                        onPerPageChange={(pp) => navigate({ per_page: pp, page: 1 })}
                    />
                )}
            </div>

            <AttendanceMarkAndBulkDrawers
                markOpen={markOpen}
                onMarkOpenChange={setMarkOpen}
                editingPunch={editingPunch}
                preset={markPreset}
                bulkOpen={bulkOpen}
                onBulkOpenChange={setBulkOpen}
                importOpen={importOpen}
                onImportOpenChange={setImportOpen}
                month={month}
                year={year}
                yearOptions={yearOptions}
                options={options}
                defaultShiftId={defaultShift?.id ? String(defaultShift.id) : ''}
                defaultStart={defaultShift?.office_start_time?.slice(0, 5) || '09:00'}
                defaultEnd={defaultShift?.office_end_time?.slice(0, 5) || '17:30'}
                onSaved={() => {
                    if (detailOpen && dayDetail) {
                        openDayDetail(dayDetail.user_id, dayDetail.date);
                    }
                }}
            />

            <AttendanceDayDetailDrawer
                open={detailOpen}
                onOpenChange={setDetailOpen}
                loading={detailLoading}
                dayDetail={dayDetail}
                canAdd={canAdd}
                onAddAnother={openMarkDrawer}
                onEditEntry={(entry) => {
                    setEditingPunch(entry);
                    setMarkOpen(true);
                }}
                onDeleteEntry={(target) => {
                    setDeleteReason('');
                    setDeleteTarget(target);
                }}
            />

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
                onConfirm={() => {
                    if (!deleteTarget) return;
                    router.delete(`/attendance/${deleteTarget.id}`, {
                        data: { reason: deleteReason || 'Deleted by administrator' },
                        preserveScroll: true,
                        onSuccess: () => {
                            setDeleteTarget(null);
                            setDeleteReason('');
                            toast.error('Attendance record deleted.');
                            if (detailOpen) setDetailOpen(false);
                        },
                    });
                }}
            >
                <Textarea
                    rows={2}
                    placeholder="Reason for deletion (optional)..."
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                />
            </ConfirmDialog>

            <Dialog open={qrOpen} onOpenChange={setQrOpen}>
                <DialogContent className="max-w-sm text-center">
                    <DialogHeader>
                        <DialogTitle>QR Code Clock-In</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-lg border border-border bg-card p-3">
                            <QrCode className="h-32 w-32 text-foreground" />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Employees can open this link to clock in directly when QR Code Clock-In is enabled in Attendance Settings.
                        </p>
                        <div className="flex items-center justify-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    const url = `${window.location.origin}/attendance/qr-clock-in`;
                                    navigator.clipboard?.writeText(url);
                                    toast.success('QR Clock-In URL copied.');
                                }}
                            >
                                <Copy className="mr-1.5 h-3.5 w-3.5" />
                                Copy Link
                            </Button>
                            <Button
                                size="sm"
                                onClick={() => {
                                    setQrOpen(false);
                                    router.get('/attendance/qr-clock-in');
                                }}
                            >
                                <LogIn className="mr-1.5 h-3.5 w-3.5" />
                                Clock In Now
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
