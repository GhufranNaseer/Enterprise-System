import {
    Calendar,
    Check,
    Clock,
    List,
    RotateCcw,
    Search,
    Trash2,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { toYmd, type CalendarLeave, type LeaveRow, type LeavesPageProps, type QuotaCard } from '../types';

export function LeavesKpiAndFilters({
    view,
    stats,
    reportingPermission,
    reportingTeamCount,
    personalQuotas,
    filters,
    search,
    onSearchChange,
    employees,
    leaveTypes,
    selectedIdsCount,
    showBulkSelection,
    canBulkStatus,
    canBulkDelete,
    hasActiveFilters,
    onApplyFilter,
    onClearAllFilters,
    onRunBulkAction,
    onClearSelection,
}: {
    view: 'list' | 'personal' | 'calendar';
    stats: LeavesPageProps['stats'];
    reportingPermission: string;
    reportingTeamCount: number;
    personalQuotas: QuotaCard[];
    filters: LeavesPageProps['filters'];
    search: string;
    onSearchChange: (v: string) => void;
    employees: LeavesPageProps['employees'];
    leaveTypes: LeavesPageProps['leaveTypes'];
    selectedIdsCount: number;
    showBulkSelection: boolean;
    canBulkStatus: boolean;
    canBulkDelete: boolean;
    hasActiveFilters: boolean;
    onApplyFilter: (patch: Partial<LeavesPageProps['filters']> & { view?: string; month?: number; year?: number; page?: number }) => void;
    onClearAllFilters: () => void;
    onRunBulkAction: (action: 'approve' | 'reject' | 'pending' | 'delete') => void;
    onClearSelection: () => void;
}) {
    const applyDatePreset = (preset: 'today' | 'week' | 'month' | 'year') => {
        const now = new Date();
        if (preset === 'today') {
            const d = toYmd(now);
            onApplyFilter({ start_date: d, end_date: d, page: 1 });
            return;
        }
        if (preset === 'week') {
            const day = now.getDay();
            const mondayOffset = day === 0 ? -6 : 1 - day;
            const start = new Date(now);
            start.setDate(now.getDate() + mondayOffset);
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            onApplyFilter({ start_date: toYmd(start), end_date: toYmd(end), page: 1 });
            return;
        }
        if (preset === 'month') {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            onApplyFilter({ start_date: toYmd(start), end_date: toYmd(end), page: 1 });
            return;
        }
        onApplyFilter({
            start_date: toYmd(new Date(now.getFullYear(), 0, 1)),
            end_date: toYmd(new Date(now.getFullYear(), 11, 31)),
            page: 1,
        });
    };

    const selectedEmployeeLabel =
        filters.employee_id === 'all'
            ? null
            : employees.find((e) => String(e.id) === String(filters.employee_id))?.name ?? null;
    const selectedLeaveTypeLabel =
        filters.leave_type_id === 'all'
            ? null
            : leaveTypes.find((lt) => String(lt.id) === String(filters.leave_type_id))?.name ?? null;

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-md border border-border bg-card overflow-hidden">
                {[
                    {
                        key: 'all',
                        label: 'All Requests',
                        value: stats.total,
                        sub: 'Grouped requests',
                        toneClass: 'text-foreground',
                        activeRing: 'bg-primary/5 ring-1 ring-inset ring-primary/30',
                        dot: null,
                    },
                    {
                        key: 'pending',
                        label: 'Pending Review',
                        value: stats.pending,
                        sub: reportingPermission === 'pre-approve' ? 'Manager pre-approval enabled' : 'Awaiting decision',
                        toneClass: 'text-amber-600 dark:text-amber-400',
                        activeRing: 'bg-amber-500/10 ring-1 ring-inset ring-amber-500/40',
                        dot: stats.pending > 0 ? 'bg-amber-500' : null,
                    },
                    {
                        key: 'approved',
                        label: 'Approved',
                        value: stats.approved,
                        sub: 'Synced with attendance',
                        toneClass: 'text-emerald-600 dark:text-emerald-400',
                        activeRing: 'bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/40',
                        dot: null,
                    },
                    {
                        key: 'rejected',
                        label: 'Rejected',
                        value: stats.rejected,
                        sub: 'Declined requests',
                        toneClass: 'text-red-600 dark:text-red-400',
                        activeRing: 'bg-red-500/10 ring-1 ring-inset ring-red-500/40',
                        dot: null,
                    },
                ].map((card) => {
                    const isActive = filters.status === card.key;
                    return (
                        <button
                            key={card.key}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() =>
                                onApplyFilter({
                                    status: isActive && card.key !== 'all' ? 'all' : card.key,
                                    page: 1,
                                })
                            }
                            className={`px-4 py-3 flex flex-col gap-1 text-left transition-colors hover:bg-muted/40 cursor-pointer ${
                                isActive ? card.activeRing : ''
                            }`}
                        >
                            <span className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                                <span className="inline-flex items-center gap-1.5">
                                    {card.dot && <span className={`h-2 w-2 rounded-full animate-pulse ${card.dot}`} />}
                                    {card.label}
                                </span>
                                {isActive && card.key !== 'all' && (
                                    <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">Active</span>
                                )}
                            </span>
                            <div className="flex items-baseline justify-between gap-2">
                                <span className={`text-xl font-semibold tracking-tight tabular-nums ${card.toneClass}`}>
                                    {card.value.toLocaleString()}
                                </span>
                                <span className="text-[11px] text-muted-foreground truncate">{card.sub}</span>
                            </div>
                        </button>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
                        {(
                            [
                                ['list', 'All Leaves', <List key="l" className="h-3.5 w-3.5" />],
                                ['personal', 'My Leaves', <UserCheck key="p" className="h-3.5 w-3.5" />],
                                ['calendar', 'Calendar View', <Calendar key="c" className="h-3.5 w-3.5" />],
                            ] as const
                        ).map(([k, label, icon]) => (
                            <button
                                key={k}
                                type="button"
                                onClick={() => onApplyFilter({ view: k, page: 1 })}
                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    view === k ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                {icon}
                                {label}
                            </button>
                        ))}
                    </div>

                    {(reportingTeamCount > 0 || filters.reporting_team) && view !== 'personal' && (
                        <Button
                            type="button"
                            variant={filters.reporting_team ? 'default' : 'outline'}
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => onApplyFilter({ reporting_team: !filters.reporting_team, page: 1 })}
                        >
                            <Users className="h-3.5 w-3.5" />
                            Reporting Team
                            {reportingTeamCount > 0 && (
                                <span
                                    className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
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

                {selectedIdsCount > 0 && showBulkSelection && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs">
                        <span className="font-semibold text-foreground mr-1">{selectedIdsCount} selected</span>
                        {canBulkStatus && (
                            <>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                                    onClick={() => onRunBulkAction('approve')}
                                >
                                    <Check className="h-3 w-3" /> Approve
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs border-amber-500/40 text-amber-700 dark:text-amber-400"
                                    onClick={() => onRunBulkAction('pending')}
                                >
                                    <Clock className="h-3 w-3" /> Set Pending
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs border-red-500/40 text-red-700 dark:text-red-400"
                                    onClick={() => onRunBulkAction('reject')}
                                >
                                    <X className="h-3 w-3" /> Reject
                                </Button>
                            </>
                        )}
                        {canBulkDelete && (
                            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => onRunBulkAction('delete')}>
                                <Trash2 className="h-3 w-3" /> Delete
                            </Button>
                        )}
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onClearSelection}>
                            Clear
                        </Button>
                    </div>
                )}
            </div>

            {view === 'personal' && personalQuotas.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {personalQuotas.map((q) => {
                        const alloc = Number(q.allocated ?? 0);
                        const used = Number(q.used ?? 0);
                        const rem = Number(q.remaining ?? 0);
                        const pct = alloc > 0 ? Math.min(100, Math.round((used / alloc) * 100)) : 0;
                        return (
                            <Card key={q.leave_type_id} className="p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: q.color || '#2563eb' }} />
                                        <span className="text-xs font-semibold truncate">{q.name}</span>
                                    </div>
                                    <Badge variant={q.paid ? 'success' : 'secondary'} className="text-[10px]">
                                        {q.paid ? 'Paid' : 'Unpaid'}
                                    </Badge>
                                </div>
                                <div className="flex items-baseline justify-between">
                                    <div>
                                        <span className="text-lg font-bold tabular-nums">{rem}</span>
                                        <span className="ml-1 text-[11px] text-muted-foreground">remaining</span>
                                    </div>
                                    <span className="text-[11px] tabular-nums text-muted-foreground">
                                        {used} / {alloc} used
                                    </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: q.color || '#2563eb' }} />
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}

            <Card className="p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <form
                        className="relative w-full sm:w-60"
                        onSubmit={(e) => {
                            e.preventDefault();
                            onApplyFilter({ search, page: 1 });
                        }}
                    >
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder="Search employee, code, reason..."
                            className="h-8 pl-8 text-xs"
                        />
                    </form>

                    {view !== 'personal' && employees.length > 1 && (
                        <div className="w-full sm:w-52">
                            <Combobox
                                value={filters.employee_id}
                                onValueChange={(v) => onApplyFilter({ employee_id: v || 'all', page: 1 })}
                                options={[
                                    { value: 'all', label: 'All Employees' },
                                    ...employees.map((e) => ({
                                        value: String(e.id),
                                        label: e.name,
                                        sublabel: e.designation ? `${e.code} • ${e.designation}` : e.code,
                                        avatar: e.image_url,
                                        initials: e.initials,
                                    })),
                                ]}
                                placeholder="All Employees"
                                searchPlaceholder="Search employee..."
                            />
                        </div>
                    )}

                    <Select value={filters.leave_type_id} onValueChange={(v) => onApplyFilter({ leave_type_id: v, page: 1 })}>
                        <SelectTrigger className="h-8 w-full sm:w-44 text-xs">
                            <SelectValue placeholder="All Leave Types" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Leave Types</SelectItem>
                            {leaveTypes.map((lt) => (
                                <SelectItem key={lt.id} value={String(lt.id)}>
                                    {lt.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={filters.status} onValueChange={(v) => onApplyFilter({ status: v, page: 1 })}>
                        <SelectTrigger className="h-8 w-full sm:w-36 text-xs">
                            <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                    </Select>

                    <div className="w-[calc(50%-0.25rem)] sm:w-36">
                        <DatePicker
                            value={filters.start_date}
                            clearable
                            placeholder="From date"
                            onStringChange={(ymd) => onApplyFilter({ start_date: ymd, page: 1 })}
                        />
                    </div>
                    <div className="w-[calc(50%-0.25rem)] sm:w-36">
                        <DatePicker
                            value={filters.end_date}
                            clearable
                            placeholder="To date"
                            onStringChange={(ymd) => onApplyFilter({ end_date: ymd, page: 1 })}
                        />
                    </div>

                    <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 text-[11px]">
                        {(['today', 'week', 'month', 'year'] as const).map((p) => (
                            <button
                                key={p}
                                type="button"
                                onClick={() => applyDatePreset(p)}
                                className="rounded px-2 py-1 capitalize font-medium text-muted-foreground hover:bg-card hover:text-foreground transition-colors cursor-pointer"
                            >
                                {p}
                            </button>
                        ))}
                    </div>

                    {hasActiveFilters && (
                        <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={onClearAllFilters}>
                            <RotateCcw className="h-3.5 w-3.5" /> Clear Filters
                        </Button>
                    )}
                </div>

                {hasActiveFilters && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                        <span className="text-muted-foreground">Active:</span>
                        {filters.search && <Badge variant="secondary">Search: &quot;{filters.search}&quot;</Badge>}
                        {selectedEmployeeLabel && <Badge variant="secondary">Employee: {selectedEmployeeLabel}</Badge>}
                        {selectedLeaveTypeLabel && <Badge variant="secondary">Type: {selectedLeaveTypeLabel}</Badge>}
                        {filters.status !== 'all' && <Badge variant="secondary" className="capitalize">Status: {filters.status}</Badge>}
                        {(filters.start_date || filters.end_date) && (
                            <Badge variant="secondary">Dates: {filters.start_date || '…'} → {filters.end_date || '…'}</Badge>
                        )}
                    </div>
                )}
            </Card>
        </div>
    );
}

export function LeavesCalendarCard({
    year,
    month,
    todayStr,
    holidaySet,
    calendarLeaves,
    rows,
    onApplyFilter,
    onOpenDetails,
}: {
    year: number;
    month: number;
    todayStr: string;
    holidaySet: Set<string>;
    calendarLeaves: CalendarLeave[];
    rows: LeaveRow[];
    onApplyFilter: (patch: { view?: string; month?: number; year?: number; start_date?: string; end_date?: string }) => void;
    onOpenDetails: (row: LeaveRow) => void;
}) {
    return (
        <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                    {new Date(year, month - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' })}
                </h3>
                <div className="flex gap-1.5">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            const prev = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
                            onApplyFilter({ view: 'calendar', ...prev });
                        }}
                    >
                        Prev
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            const now = new Date();
                            onApplyFilter({ view: 'calendar', month: now.getMonth() + 1, year: now.getFullYear() });
                        }}
                    >
                        Today
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            const next = month === 12 ? { month: 1, year: year + 1 } : { month: month + 1, year };
                            onApplyFilter({ view: 'calendar', ...next });
                        }}
                    >
                        Next
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-xs">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="py-1 text-center font-semibold text-muted-foreground">
                        {d}
                    </div>
                ))}
                {Array.from({ length: new Date(year, month - 1, 1).getDay() }).map((_, i) => (
                    <div key={`empty-${i}`} className="min-h-[76px] rounded bg-muted/30 p-1" />
                ))}
                {Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => i + 1).map((day) => {
                    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayItems = calendarLeaves.filter((l) => l.leave_date === dateStr);
                    const isToday = dateStr === todayStr;
                    const isHoliday = holidaySet.has(dateStr);
                    return (
                        <div
                            key={day}
                            className={`min-h-[76px] rounded border p-1.5 ${
                                isToday ? 'border-primary bg-primary/5' : isHoliday ? 'border-amber-500/30 bg-amber-500/5' : 'border-border bg-background'
                            }`}
                        >
                            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                                <span className={isToday ? 'text-primary font-bold' : ''}>{day}</span>
                                {isHoliday && <span className="text-[9px] font-medium text-amber-600 dark:text-amber-400">Holiday</span>}
                            </div>
                            <div className="space-y-1">
                                {dayItems.slice(0, 3).map((item) => {
                                    const matchedRow = rows.find(
                                        (r) => r.id === item.id || (item.group_token && r.group_token === item.group_token),
                                    );
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => {
                                                if (matchedRow) {
                                                    onOpenDetails(matchedRow);
                                                } else {
                                                    onApplyFilter({ view: 'list', start_date: dateStr, end_date: dateStr });
                                                }
                                            }}
                                            title={`${item.employee} — ${item.leave_type} (${item.status})`}
                                            className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-white hover:opacity-90 cursor-pointer"
                                            style={{ backgroundColor: item.leave_color || '#2563eb' }}
                                        >
                                            {item.employee}
                                        </button>
                                    );
                                })}
                                {dayItems.length > 3 && (
                                    <button
                                        type="button"
                                        onClick={() => onApplyFilter({ view: 'list', start_date: dateStr, end_date: dateStr })}
                                        className="text-[10px] font-medium text-primary hover:underline cursor-pointer"
                                    >
                                        +{dayItems.length - 3} more
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
