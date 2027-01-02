import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Download } from 'lucide-react';
import { GatePassRecord } from './types';

interface Props {
    records: { data: GatePassRecord[]; current_page: number; last_page: number; total: number };
    filters: { dateFrom: string; dateTo: string; status: string };
}

export default function GatePassReports({ records, filters }: Props) {
    const [dateFrom, setDateFrom] = useState(filters.dateFrom);
    const [dateTo, setDateTo] = useState(filters.dateTo);

    return (
        <AppLayout title="Gate Pass Reports">
            <Head title="Gate Pass Reports" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Link href="/gate-pass"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button></Link>
                        <h1 className="text-xl font-semibold">Gate Pass Reports</h1>
                    </div>
                    <a href="/gate-pass/reports/export"><Button size="sm" variant="outline"><Download className="h-4 w-4 mr-1" /> Export CSV</Button></a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Input type="date" className="w-40" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                    <Input type="date" className="w-40" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                    <Button size="sm" onClick={() => router.get('/gate-pass/reports', { date_from: dateFrom, date_to: dateTo }, { preserveState: true, only: ['records', 'filters'] })}>Apply</Button>
                </div>
                <Card>
                    <CardContent className="p-0 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="p-3">GP #</th>
                                    <th className="p-3">Date</th>
                                    <th className="p-3">Requester</th>
                                    <th className="p-3">Type</th>
                                    <th className="p-3">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {records.data.map((r) => (
                                    <tr key={r.id} className="border-b last:border-0">
                                        <td className="p-3 font-mono text-xs">{r.request_number}</td>
                                        <td className="p-3 text-xs">{r.request_date}</td>
                                        <td className="p-3 text-xs">{r.requester?.name || '-'}</td>
                                        <td className="p-3 text-xs">{r.type}</td>
                                        <td className="p-3"><Badge variant="secondary">{r.status}</Badge></td>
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
