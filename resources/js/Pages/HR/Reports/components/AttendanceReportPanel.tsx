import { Link } from '@inertiajs/react';
import { ArrowUpDown, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { AttendanceReportRow } from '../types';

type SortKey = 'name' | 'present' | 'late' | 'half_day' | 'leaves' | 'absent' | 'total_minutes' | 'net_payable_days';

export function AttendanceReportPanel({
    report,
    exportUrl,
}: {
    report: {
        rows: AttendanceReportRow[];
        period_days: number;
        totals: {
            employees: number;
            present: number;
            late: number;
            half_day: number;
            leaves: number;
            absent: number;
            total_hours: string;
        };
    };
    exportUrl: string;
}) {
    const [sortKey, setSortKey] = useState<SortKey>('name');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [selectedRow, setSelectedRow] = useState<AttendanceReportRow | null>(null);
    const [breakdownEntries, setBreakdownEntries] = useState<Array<{
        id: number;
        date: string;
        shift: string;
        clock_in: string;
        clock_out: string;
        hours: string;
        status: string;
        working_from: string;
    }>>([]);
    const [loadingBreakdown, setLoadingBreakdown] = useState(false);

    const openBreakdown = async (row: AttendanceReportRow) => {
        setSelectedRow(row);
        setLoadingBreakdown(true);
        try {
            const res = await fetch(`/reports/attendance/${row.user_id}`, { headers: { Accept: 'application/json' } });
            if (res.ok) {
                const json = await res.json();
                setBreakdownEntries(json.entries ?? []);
            }
        } finally {
            setLoadingBreakdown(false);
        }
    };

    const toggleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortDir(key === 'name' ? 'asc' : 'desc');
        }
    };

    const sortedRows = useMemo(() => {
        const copy = [...report.rows];
        copy.sort((a, b) => {
            const av = a[sortKey];
            const bv = b[sortKey];
            const cmp = typeof av === 'string' ? av.localeCompare(String(bv)) : Number(av) - Number(bv);
            return sortDir === 'asc' ? cmp : -cmp;
        });
        return copy;
    }, [report.rows, sortKey, sortDir]);

    return (
        <div className="space-y-4">
            <KpiStrip
                metrics={[
                    { label: 'Employees Evaluated', value: String(report.totals.employees), tone: 'neutral' },
                    { label: 'Total Present Days', value: String(report.totals.present), change: `${report.totals.leaves} leave days`, tone: 'success' },
                    { label: 'Late / Half-Days', value: `${report.totals.late} / ${report.totals.half_day}`, tone: 'warning' },
                    { label: 'Total Hours Logged', value: report.totals.total_hours, change: `${report.totals.absent} absent`, tone: 'info' },
                ]}
            />

            <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                    Period span: <strong className="text-foreground tabular-nums">{report.period_days}</strong> calendar days (Asia/Karachi PKT).
                </p>
                <Button variant="outline" size="sm" asChild>
                    <a href={exportUrl}>
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Export Attendance CSV
                    </a>
                </Button>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Attendance Report Table" tabIndex={0}>
                    <table className="w-full text-left text-xs">
                        <caption className="sr-only">Employee date-range attendance summary and net payable days</caption>
                        <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                            <tr>
                                {(
                                    [
                                        ['name', 'Employee'],
                                        ['present', 'Present'],
                                        ['late', 'Late'],
                                        ['half_day', 'Half Day'],
                                        ['leaves', 'Leaves'],
                                        ['absent', 'Absent'],
                                        ['total_minutes', 'Hours Worked'],
                                        ['net_payable_days', 'Net Payable'],
                                    ] as Array<[SortKey, string]>
                                ).map(([key, label]) => (
                                    <th
                                        key={key}
                                        scope="col"
                                        aria-sort={sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                                        className="px-3.5 py-2.5 font-semibold"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => toggleSort(key)}
                                            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                                        >
                                            {label}
                                            <ArrowUpDown className="h-3 w-3 opacity-60" />
                                        </button>
                                    </th>
                                ))}
                                <th scope="col" className="px-3.5 py-2.5 font-semibold text-right">Deductions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {sortedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                                        No attendance summary records match the selected filters.
                                    </td>
                                </tr>
                            ) : (
                                sortedRows.map((r) => (
                                    <tr key={r.user_id} onClick={() => openBreakdown(r)} className="cursor-pointer hover:bg-muted/25">
                                        <td className="px-3.5 py-2.5">
                                            <div className="flex items-center gap-2.5">
                                                <Avatar className="h-7 w-7 shrink-0">
                                                    {r.image_url && <AvatarImage src={r.image_url} alt={r.name} />}
                                                    <AvatarFallback className="text-[10px]">{r.initials}</AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={`/employees/${r.employee_id}`}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="font-medium text-foreground hover:text-primary hover:underline"
                                                    >
                                                        {r.name}
                                                    </Link>
                                                    <div className="text-[11px] text-muted-foreground truncate">
                                                        {r.employee_code} · {r.department}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums font-medium">
                                            {r.present} <span className="text-[11px] text-muted-foreground">/ {r.working_days}</span>
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            {r.late > 0 ? <Badge variant="warning">{r.late}</Badge> : <span className="text-muted-foreground">0</span>}
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            {r.half_day > 0 ? <Badge variant="secondary">{r.half_day}</Badge> : <span className="text-muted-foreground">0</span>}
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">{r.leaves}</td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            {r.absent > 0 ? <Badge variant="danger">{r.absent}</Badge> : <span className="text-muted-foreground">0</span>}
                                        </td>
                                        <td className="px-3.5 py-2.5 font-mono tabular-nums">{r.total_hours}</td>
                                        <td className="px-3.5 py-2.5 tabular-nums font-semibold text-foreground">
                                            {r.net_payable_days} <span className="text-[11px] font-normal text-muted-foreground">/ {r.active_days}</span>
                                        </td>
                                        <td className="px-3.5 py-2.5 text-right tabular-nums">
                                            {r.deductions > 0 ? (
                                                <span className="font-medium text-destructive">-{r.deductions}d</span>
                                            ) : (
                                                <span className="text-muted-foreground">0</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ActionDrawer
                open={Boolean(selectedRow)}
                onOpenChange={(o) => !o && setSelectedRow(null)}
                title={selectedRow ? `${selectedRow.name} — Attendance Breakdown` : 'Attendance Breakdown'}
                description={selectedRow ? `${selectedRow.employee_code} · ${selectedRow.present} present · ${selectedRow.total_hours}` : ''}
            >
                {loadingBreakdown ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">Loading attendance entries...</p>
                ) : breakdownEntries.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No attendance punches recorded in this period.</p>
                ) : (
                    <div className="space-y-2">
                        {breakdownEntries.map((entry) => (
                            <div key={entry.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                                <div>
                                    <p className="font-medium">{entry.date}</p>
                                    <p className="text-[11px] text-muted-foreground">
                                        {entry.clock_in} – {entry.clock_out} · {entry.shift}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <Badge variant={entry.status === 'Late' ? 'warning' : entry.status === 'Half Day' ? 'secondary' : 'outline'} className="text-[10px]">
                                        {entry.status}
                                    </Badge>
                                    <p className="mt-0.5 text-[11px] font-mono text-muted-foreground tabular-nums">{entry.hours}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </ActionDrawer>
        </div>
    );
}
