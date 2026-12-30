import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { AlertTriangle, Search } from 'lucide-react';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { TablePagination } from '@/components/erp/TablePagination';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

interface AttendanceRow {
    id: number;
    employee: string;
    shift: string;
    date: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    source: string;
    late: boolean;
    half_day: boolean;
}

interface Props {
    records: {
        data: AttendanceRow[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; late: number; half_day: number; latest_date: string };
    filters: { search: string; flag: string; date: string; per_page: number };
    policyNotice: {
        settings_end: string;
        settings_grace: number;
        shift_name: string;
        shift_end: string;
        shift_grace: number;
    } | null;
}

export default function AttendanceIndex({ records, stats, filters, policyNotice }: Props) {
    const [search, setSearch] = useState(filters.search);

    const applyFilter = (patch: Partial<typeof filters>) => {
        router.get(
            '/attendance',
            { ...filters, search, ...patch },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    return (
        <AppLayout>
            <Head title="Attendance" />

            <PageHeader
                title="Attendance"
                description="Daily check-in and check-out logs, late marks, and shift alignment."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Attendance' },
                ]}
            />

            <div className="space-y-4">
                <KpiStrip
                    metrics={[
                        { label: 'Total Records', value: stats.total.toLocaleString(), tone: 'neutral' },
                        { label: 'Late Marks', value: stats.late.toLocaleString(), tone: 'warning' },
                        { label: 'Half Days', value: stats.half_day.toLocaleString(), tone: 'danger' },
                        { label: 'Latest Entry', value: stats.latest_date, tone: 'info' },
                    ]}
                />

                {policyNotice && policyNotice.settings_grace !== policyNotice.shift_grace && (
                    <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>
                            <strong>Policy discrepancy preserved for review:</strong> Org attendance settings list{' '}
                            <code>{policyNotice.settings_grace}m</code> grace / <code>{policyNotice.settings_end}</code> end time,
                            while default shift <strong>{policyNotice.shift_name}</strong> lists{' '}
                            <code>{policyNotice.shift_grace}m</code> grace / <code>{policyNotice.shift_end}</code> end time.
                        </span>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <form
                        className="relative w-full sm:w-64"
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ search });
                        }}
                    >
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search employee..."
                            className="pl-8"
                        />
                    </form>

                    <Select value={filters.flag} onValueChange={(v) => applyFilter({ flag: v })}>
                        <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Records</SelectItem>
                            <SelectItem value="late">Late Only</SelectItem>
                            <SelectItem value="half_day">Half Day Only</SelectItem>
                        </SelectContent>
                    </Select>

                    <div className="w-44">
                        <DatePicker
                            value={filters.date}
                            clearable
                            placeholder="Filter by date"
                            onStringChange={(ymd) => applyFilter({ date: ymd })}
                        />
                    </div>
                </div>

                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5">Date</th>
                                    <th className="px-4 py-2.5">Employee</th>
                                    <th className="px-4 py-2.5 hidden sm:table-cell">Shift</th>
                                    <th className="px-4 py-2.5">Check In</th>
                                    <th className="px-4 py-2.5">Check Out</th>
                                    <th className="px-4 py-2.5 hidden md:table-cell">Source</th>
                                    <th className="px-4 py-2.5">Flags</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {records.data.map((r) => (
                                    <tr key={r.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{r.date}</td>
                                        <td className="px-4 py-2.5 font-medium text-foreground">{r.employee}</td>
                                        <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">{r.shift}</td>
                                        <td className="px-4 py-2.5 font-mono text-[11px]">{r.clock_in}</td>
                                        <td className="px-4 py-2.5 font-mono text-[11px]">{r.clock_out}</td>
                                        <td className="px-4 py-2.5 hidden md:table-cell text-muted-foreground">{r.source}</td>
                                        <td className="px-4 py-2.5 space-x-1">
                                            {!r.late && !r.half_day && <Badge variant="success">On Time</Badge>}
                                            {r.late && <Badge variant="warning">Late</Badge>}
                                            {r.half_day && <Badge variant="danger">Half Day</Badge>}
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
                        label="records"
                        onPerPageChange={(size) => applyFilter({ per_page: size })}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
