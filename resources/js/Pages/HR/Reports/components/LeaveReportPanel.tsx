import { Link } from '@inertiajs/react';
import { Download, Eye } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { EmployeeLeaveBreakdownPayload, LeaveReportRow } from '../types';

export function LeaveReportPanel({
    report,
    startDate,
    endDate,
    exportUrl,
}: {
    report: {
        rows: LeaveReportRow[];
        totals: {
            employees: number;
            approved_days: number;
            pending_days: number;
            upcoming_days: number;
            paid_days: number;
            unpaid_days: number;
        };
    };
    startDate: string;
    endDate: string;
    exportUrl: string;
}) {
    const [detailOpen, setDetailOpen] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [detailTab, setDetailTab] = useState<'approved' | 'pending' | 'upcoming'>('approved');
    const [breakdown, setBreakdown] = useState<EmployeeLeaveBreakdownPayload | null>(null);

    const openBreakdown = async (userId: number, initialTab: 'approved' | 'pending' | 'upcoming' = 'approved') => {
        setDetailTab(initialTab);
        setDetailOpen(true);
        setLoadingDetail(true);
        try {
            const res = await fetch(
                `/reports/leaves/${userId}?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`,
                { headers: { Accept: 'application/json' } },
            );
            if (!res.ok) throw new Error('Failed to load leave breakdown');
            const json = (await res.json()) as EmployeeLeaveBreakdownPayload;
            setBreakdown(json);
        } catch {
            toast.error('Unable to load employee leave breakdown.');
            setDetailOpen(false);
        } finally {
            setLoadingDetail(false);
        }
    };

    return (
        <div className="space-y-4">
            <KpiStrip
                metrics={[
                    { label: 'Employees', value: String(report.totals.employees), tone: 'neutral' },
                    { label: 'Approved Leave Days', value: String(report.totals.approved_days), change: `${report.totals.paid_days} paid · ${report.totals.unpaid_days} unpaid`, tone: 'success' },
                    { label: 'Pending Review', value: String(report.totals.pending_days), tone: 'warning' },
                    { label: 'Upcoming Scheduled', value: String(report.totals.upcoming_days), tone: 'info' },
                ]}
            />

            <div className="flex justify-end">
                <Button variant="outline" size="sm" asChild>
                    <a href={exportUrl}>
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Export Leave Report CSV
                    </a>
                </Button>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Leave Report Table" tabIndex={0}>
                    <table className="w-full text-left text-xs">
                        <caption className="sr-only">Employee leave usage and quota balance report</caption>
                        <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                            <tr>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Employee</th>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Approved</th>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Paid / Unpaid</th>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Pending</th>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Upcoming</th>
                                <th scope="col" className="px-3.5 py-2.5 font-semibold">Cycle Quota Balance</th>
                                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Details</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {report.rows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                                        No employee leave records match the selected filters.
                                    </td>
                                </tr>
                            ) : (
                                report.rows.map((r) => (
                                    <tr key={r.user_id} className="hover:bg-muted/25">
                                        <td className="px-3.5 py-2.5">
                                            <div className="flex items-center gap-2.5">
                                                <Avatar className="h-7 w-7 shrink-0">
                                                    {r.image_url && <AvatarImage src={r.image_url} alt={r.name} />}
                                                    <AvatarFallback className="text-[10px]">{r.initials}</AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <Link
                                                        href={`/employees/${r.employee_id}?tab=leaves`}
                                                        className="font-medium text-foreground hover:text-primary hover:underline"
                                                    >
                                                        {r.name}
                                                    </Link>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {r.employee_code} · {r.department}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            <button
                                                type="button"
                                                onClick={() => openBreakdown(r.user_id, 'approved')}
                                                className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                            >
                                                {r.approved_days}
                                            </button>
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums text-muted-foreground">
                                            {r.paid_days} paid · {r.unpaid_days} unpaid
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            {r.pending_days > 0 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => openBreakdown(r.user_id, 'pending')}
                                                    className="cursor-pointer"
                                                >
                                                    <Badge variant="warning">{r.pending_days}</Badge>
                                                </button>
                                            ) : (
                                                <span className="text-muted-foreground">0</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            {r.upcoming_days > 0 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => openBreakdown(r.user_id, 'upcoming')}
                                                    className="cursor-pointer"
                                                >
                                                    <Badge variant="secondary">{r.upcoming_days}</Badge>
                                                </button>
                                            ) : (
                                                <span className="text-muted-foreground">0</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-2.5 tabular-nums">
                                            <span className="font-semibold text-foreground">{r.quota_remaining}</span>
                                            <span className="text-muted-foreground"> / {r.quota_allocated} left</span>
                                        </td>
                                        <td className="px-3.5 py-2.5 text-right">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 px-2.5 text-xs"
                                                onClick={() => openBreakdown(r.user_id, 'approved')}
                                            >
                                                <Eye className="mr-1 h-3.5 w-3.5" />
                                                View
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ActionDrawer
                open={detailOpen}
                onOpenChange={setDetailOpen}
                size="lg"
                title={breakdown ? `Leave Breakdown — ${breakdown.name}` : 'Employee Leave Breakdown'}
                description={`Detailed leave ledger and active cycle quota usage (${startDate} to ${endDate}).`}
            >
                {loadingDetail || !breakdown ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">Loading leave breakdown...</p>
                ) : (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {breakdown.quotas.map((q) => (
                                <Card key={q.leave_type_id} className="p-2.5 text-xs">
                                    <div className="flex items-center gap-1.5 font-semibold truncate">
                                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: q.color }} />
                                        <span className="truncate">{q.name}</span>
                                    </div>
                                    <div className="mt-1 tabular-nums text-muted-foreground">
                                        Remaining: <strong className="text-foreground">{q.remaining}</strong> / {q.allocated}
                                    </div>
                                </Card>
                            ))}
                        </div>

                        <Tabs value={detailTab} onValueChange={(v) => setDetailTab(v as 'approved' | 'pending' | 'upcoming')}>
                            <TabsList aria-label="Leave breakdown categories" className="w-full justify-start">
                                <TabsTrigger value="approved">Approved ({breakdown.approved.length})</TabsTrigger>
                                <TabsTrigger value="pending">Pending ({breakdown.pending.length})</TabsTrigger>
                                <TabsTrigger value="upcoming">Upcoming ({breakdown.upcoming.length})</TabsTrigger>
                            </TabsList>

                            {(['approved', 'pending', 'upcoming'] as const).map((bucket) => (
                                <TabsContent key={bucket} value={bucket} className="pt-2">
                                    <Card className="divide-y divide-border">
                                        {breakdown[bucket].length === 0 ? (
                                            <p className="p-6 text-center text-xs text-muted-foreground">No {bucket} leaves in this range.</p>
                                        ) : (
                                            breakdown[bucket].map((entry) => (
                                                <div key={entry.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
                                                    <div>
                                                        <div className="flex items-center gap-2 font-medium text-foreground">
                                                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                                                            <span>{entry.leave_type}</span>
                                                            <Badge variant="outline" className="text-[10px]">{entry.duration}</Badge>
                                                        </div>
                                                        <div className="mt-0.5 text-[11px] text-muted-foreground">{entry.reason}</div>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <div className="font-mono tabular-nums">{entry.date}</div>
                                                        <div className="text-[10px] text-muted-foreground">
                                                            {entry.paid ? 'Paid' : 'Unpaid'}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </Card>
                                </TabsContent>
                            ))}
                        </Tabs>
                    </div>
                )}
            </ActionDrawer>
        </div>
    );
}
