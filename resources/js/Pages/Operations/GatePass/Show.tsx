import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ArrowLeft, CheckCircle2, Printer, RotateCcw, XCircle } from 'lucide-react';
import { GatePassRecord } from './types';

interface Props {
    gatePass: GatePassRecord;
    can: { approve: boolean; authorize: boolean; verify: boolean; edit: boolean; delete: boolean };
}

export default function GatePassShow({ gatePass, can }: Props) {
    const [remarks, setRemarks] = useState('');
    const [returnQtys, setReturnQtys] = useState<Record<number, string>>({});

    return (
        <AppLayout title={gatePass.request_number}>
            <Head title={gatePass.request_number} />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Link href="/gate-pass"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button></Link>
                        <div>
                            <h1 className="text-lg font-semibold">{gatePass.request_number}</h1>
                            <p className="text-xs text-muted-foreground">{gatePass.request_date} • {gatePass.requester?.name || '-'} • <Badge variant="secondary">{gatePass.status}</Badge></p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/gate-pass/${gatePass.id}/print`}><Button size="sm" variant="outline"><Printer className="h-3.5 w-3.5 mr-1" /> Print</Button></Link>
                        {can.approve && gatePass.status === 'pending_hod' && (
                            <Button size="sm" onClick={() => router.post(`/gate-pass/${gatePass.id}/approve`, { remarks }, { preserveScroll: true })}>
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> HOD Approve
                            </Button>
                        )}
                        {can.authorize && gatePass.status === 'pending_store' && (
                            <Button size="sm" onClick={() => router.post(`/gate-pass/${gatePass.id}/authorize`, { remarks }, { preserveScroll: true })}>
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Store Authorize
                            </Button>
                        )}
                        {can.verify && gatePass.status === 'pending_security' && (
                            <Button size="sm" onClick={() => router.post(`/gate-pass/${gatePass.id}/verify`, { remarks }, { preserveScroll: true })}>
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Security Verify
                            </Button>
                        )}
                        {(can.approve || can.authorize || can.verify) && !['completed', 'rejected'].includes(gatePass.status) && (
                            <Button size="sm" variant="destructive" onClick={() => router.post(`/gate-pass/${gatePass.id}/reject`, { remarks }, { preserveScroll: true })}>
                                <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 space-y-4">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Items</CardTitle></CardHeader>
                            <CardContent className="p-0 overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="p-3">Item</th>
                                            <th className="p-3">Qty</th>
                                            <th className="p-3">Returned</th>
                                            <th className="p-3">Serial #</th>
                                            {gatePass.status === 'open' && <th className="p-3">Return Qty</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(gatePass.items ?? []).map((it) => (
                                            <tr key={it.id} className="border-b last:border-0">
                                                <td className="p-3 font-medium">{it.item_name}</td>
                                                <td className="p-3">{it.quantity} {it.unit}</td>
                                                <td className="p-3">{it.returned_quantity ?? 0}</td>
                                                <td className="p-3 text-xs text-muted-foreground">{it.serial_number || '-'}</td>
                                                {gatePass.status === 'open' && it.id && (
                                                    <td className="p-3">
                                                        <Input type="number" className="w-24 h-8" placeholder="0" value={returnQtys[it.id] || ''} onChange={(e) => setReturnQtys({ ...returnQtys, [it.id!]: e.target.value })} />
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>

                        {gatePass.status === 'open' && (
                            <div className="flex justify-end">
                                <Button size="sm" onClick={() => router.post(`/gate-pass/${gatePass.id}/return`, {
                                    items: (gatePass.items ?? []).map((it) => ({ id: it.id, quantity: Number(returnQtys[it.id!] || 0) })),
                                    remarks,
                                }, { preserveScroll: true })}>
                                    <RotateCcw className="h-3.5 w-3.5 mr-1" /> Record Return
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="space-y-4">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Details & Remarks</CardTitle></CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                <div><span className="text-muted-foreground">Type:</span> {gatePass.type.toUpperCase()} ({gatePass.return_type})</div>
                                <div><span className="text-muted-foreground">From:</span> {gatePass.from_location || '-'}</div>
                                <div><span className="text-muted-foreground">To:</span> {gatePass.to_location || '-'}</div>
                                <div><span className="text-muted-foreground">Purpose:</span> {gatePass.purpose}</div>
                                <Input placeholder="Approval / Action remarks..." value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Approval Timeline</CardTitle></CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {(gatePass.approval_logs ?? []).map((log) => (
                                    <div key={log.id} className="border-b pb-2 last:border-0">
                                        <div className="font-medium">{log.action} • {log.user?.name || 'System'}</div>
                                        <div className="text-muted-foreground">{log.remarks || '-'} ({log.created_at})</div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
