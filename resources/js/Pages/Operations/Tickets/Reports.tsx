import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Download } from 'lucide-react';

interface Props {
    summary: { total: number; open: number; pending: number; resolved: number; closed: number };
    byAgent: { agent_id: number | null; total: number; resolved: number; closed: number; open: number; agent?: { name: string } | null }[];
    filters: { dateFrom: string; dateTo: string };
}

export default function TicketReports({ summary, byAgent, filters }: Props) {
    const [dateFrom, setDateFrom] = useState(filters.dateFrom);
    const [dateTo, setDateTo] = useState(filters.dateTo);

    return (
        <AppLayout title="Ticket Reports">
            <Head title="Ticket Reports" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Link href="/tickets"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button></Link>
                        <h1 className="text-xl font-semibold">Ticket Reports</h1>
                    </div>
                    <a href="/tickets/export"><Button size="sm" variant="outline"><Download className="h-4 w-4 mr-1" /> Export CSV</Button></a>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Input type="date" className="w-40" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                    <Input type="date" className="w-40" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                    <Button size="sm" onClick={() => router.get('/tickets/reports', { date_from: dateFrom, date_to: dateTo }, { preserveState: true, only: ['summary', 'byAgent', 'filters'] })}>
                        Apply
                    </Button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{summary.total}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Open</p><p className="text-xl font-bold text-red-600">{summary.open}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Pending</p><p className="text-xl font-bold text-amber-600">{summary.pending}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Resolved</p><p className="text-xl font-bold text-emerald-600">{summary.resolved}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Closed</p><p className="text-xl font-bold">{summary.closed}</p></CardContent></Card>
                </div>

                <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm">Agent-wise Ticket Breakdown</CardTitle></CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="p-3">Agent</th>
                                    <th className="p-3">Total</th>
                                    <th className="p-3">Open</th>
                                    <th className="p-3">Resolved</th>
                                    <th className="p-3">Closed</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byAgent.map((row, idx) => (
                                    <tr key={idx} className="border-b last:border-0">
                                        <td className="p-3 font-medium">{row.agent?.name || 'Unassigned'}</td>
                                        <td className="p-3">{row.total}</td>
                                        <td className="p-3">{row.open}</td>
                                        <td className="p-3">{row.resolved}</td>
                                        <td className="p-3">{row.closed}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
