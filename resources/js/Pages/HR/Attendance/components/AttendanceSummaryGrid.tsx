import { Link } from '@inertiajs/react';
import { Check, Clock, Plane, Star, X } from 'lucide-react';
import { useId } from 'react';
import { EmptyState } from '@/components/erp/EmptyState';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import {
    formatSourceLabel,
    MONTHS,
    type DayCell,
    type DayHeader,
    type HourRow,
    type SummaryRow,
} from '../types';

function renderCellIcon(cell: DayCell) {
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
}

export function AttendanceSummaryGrid({
    mode,
    month,
    year,
    headers,
    summaryRows,
    hourRows,
    canAdd,
    hasActiveFilters,
    onClearFilters,
    onOpenDayDetail,
    onOpenMark,
}: {
    mode: 'summary' | 'by_hour';
    month: number;
    year: number;
    headers: DayHeader[];
    summaryRows: SummaryRow[];
    hourRows: HourRow[];
    canAdd: boolean;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    onOpenDayDetail: (userId: number, dateStr: string) => void;
    onOpenMark: (userId: number, dateStr: string) => void;
}) {
    const captionId = useId();

    if (mode === 'by_hour') {
        return (
            <Card className="overflow-hidden">
                <div
                    tabIndex={0}
                    role="region"
                    aria-labelledby={captionId}
                    className="overflow-auto max-h-[72vh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                    <table className="w-full border-separate border-spacing-0 text-xs">
                        <caption id={captionId} className="sr-only">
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
                                {headers.map((dh) => (
                                    <th
                                        key={dh.day}
                                        scope="col"
                                        className="min-w-[44px] border-b border-border bg-card px-1 py-1.5 text-center"
                                    >
                                        <span className="block text-[9px] uppercase opacity-70">{dh.weekday.slice(0, 2)}</span>
                                        <span className="text-[11px] font-semibold tabular-nums">{dh.day}</span>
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
                                        <div className="font-medium text-foreground truncate max-w-[180px]">{row.name}</div>
                                        <div className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                                            {row.employee_code} • {row.department}
                                        </div>
                                    </th>
                                    {headers.map((dh) => {
                                        const cell = row.days[dh.day] ?? { hours: '-', minutes: 0, status: 'future' };
                                        return (
                                            <td
                                                key={dh.day}
                                                className="border-b border-border px-1 py-2 text-center text-[11px] tabular-nums"
                                            >
                                                {cell.attendance_id ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenDayDetail(row.user_id, dh.date)}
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
        );
    }

    if (summaryRows.length === 0) {
        return (
            <EmptyState
                title="No attendance rows matched"
                description="Try adjusting the selected month, year, or employee filters."
                actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
                onAction={hasActiveFilters ? onClearFilters : undefined}
            />
        );
    }

    return (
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
                <span className="text-[11px]">Click any cell to inspect punches &amp; biometric audit history</span>
            </div>

            <div
                tabIndex={0}
                role="region"
                aria-labelledby={captionId}
                className="overflow-auto max-h-[72vh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
                <table className="w-full border-separate border-spacing-0 text-xs">
                    <caption id={captionId} className="sr-only">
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
                            {headers.map((dh) => (
                                <th
                                    key={dh.day}
                                    scope="col"
                                    className={`min-w-[32px] border-b border-border px-1 py-1.5 text-center ${
                                        dh.is_today ? 'bg-primary/10 text-primary' : dh.is_weekend ? 'bg-muted/60' : 'bg-card'
                                    }`}
                                >
                                    <span className="block text-[9px] uppercase tracking-tight opacity-75">{dh.weekday.slice(0, 2)}</span>
                                    <span className="text-[11px] font-semibold tabular-nums">{dh.day}</span>
                                </th>
                            ))}
                            <th scope="col" title="Present" className="border-b border-l border-border bg-card px-2 py-2 text-center font-semibold text-emerald-600">
                                P
                            </th>
                            <th scope="col" title="Late" className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-amber-600">
                                L
                            </th>
                            <th scope="col" title="Half Days" className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-orange-600">
                                HD
                            </th>
                            <th scope="col" title="Absent" className="border-b border-border bg-card px-2 py-2 text-center font-semibold text-rose-600">
                                A
                            </th>
                            <th scope="col" title="Net Payable Days" className="border-b border-l border-border bg-card px-3 py-2 text-right font-semibold text-foreground whitespace-nowrap">
                                Payable
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {summaryRows.map((row) => {
                            const t = row.totals;
                            const payableTooltip = `Payable: ${t.payable_days}/${t.total_days} | Present: ${t.present} | Leaves: ${t.leave} | Holidays/Off: ${t.holiday + t.day_off} | Deductions: -${t.total_deductions}d`;

                            return (
                                <tr key={row.user_id} className="group hover:bg-muted/30">
                                    <th
                                        scope="row"
                                        className="sticky left-0 z-10 border-b border-r border-border bg-card group-hover:bg-muted/40 px-3 py-2 text-left font-normal"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <Avatar className="h-6 w-6">
                                                {row.image_url && <AvatarImage src={row.image_url} alt={row.name} />}
                                                <AvatarFallback className="text-[9px]">{row.initials}</AvatarFallback>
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

                                    {headers.map((dh) => {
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
                                                    dh.is_today ? 'bg-primary/5' : dh.is_weekend ? 'bg-muted/25' : ''
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    title={tipParts.join(' • ')}
                                                    onClick={() => {
                                                        if (hasRecord) {
                                                            onOpenDayDetail(row.user_id, dh.date);
                                                        } else if (canAdd && cell.status !== 'before_joining') {
                                                            onOpenMark(row.user_id, dh.date);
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
                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-amber-600">{t.late}</td>
                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-orange-600">{t.half_day}</td>
                                    <td className="border-b border-border px-2 py-2 text-center tabular-nums text-rose-600">{t.absent}</td>
                                    <td
                                        title={payableTooltip}
                                        className="border-b border-l border-border px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap"
                                    >
                                        <span className="text-foreground">{t.payable_days}</span>
                                        <span className="text-muted-foreground font-normal"> / {t.total_days}</span>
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
    );
}
