import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    CheckCircle2,
    Download,
    MapPin,
    Paperclip,
    Printer,
    RotateCcw,
    Truck,
    Upload,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AppLayout } from '@/Layouts/AppLayout';
import type { GatePassRequestRow } from './types';

interface Props {
    gatePass: GatePassRequestRow;
    can: {
        approve: boolean;
        authorize: boolean;
        verify: boolean;
        edit: boolean;
        delete: boolean;
    };
}

export default function GatePassShow({ gatePass, can }: Props) {
    const [remarks, setRemarks] = useState('');
    const [returnQtys, setReturnQtys] = useState<Record<number, string>>({});
    const [uploading, setUploading] = useState(false);

    const isRejected = ['rejected_hod', 'rejected_store', 'rejected_security'].includes(gatePass.status);

    const postAction = (url: string, label: string) => {
        router.post(
            url,
            { remarks },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`${label} completed.`);
                    setRemarks('');
                },
                onError: () => toast.error(`Failed to ${label.toLowerCase()}.`),
            },
        );
    };

    const submitReturn = () => {
        const items = Object.entries(returnQtys)
            .map(([id, qty]) => ({ id: Number(id), quantity: Number(qty) }))
            .filter((i) => i.quantity > 0);
        if (items.length === 0) {
            toast.error('Enter return quantity for at least one item.');
            return;
        }
        router.post(
            `/gate-pass/${gatePass.id}/return`,
            { items, remarks },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Return recorded.');
                    setReturnQtys({});
                    setRemarks('');
                },
            },
        );
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        router.post(
            `/gate-pass/${gatePass.id}/attachments`,
            { file },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => toast.success('Attachment uploaded.'),
                onError: () => toast.error('Failed to upload attachment.'),
                onFinish: () => {
                    setUploading(false);
                    e.target.value = '';
                },
            },
        );
    };

    return (
        <AppLayout>
            <Head title={`Gate Pass ${gatePass.request_number}`} />
            <div className="space-y-4">
                {/* Top Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/gate-pass">
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                                Back
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-lg font-semibold">Gate Pass Detail: {gatePass.request_number}</h1>
                                <Badge variant="secondary" className="uppercase">
                                    {gatePass.status.replaceAll('_', ' ')}
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {gatePass.request_date} • {gatePass.requester?.name}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href={`/gate-pass/${gatePass.id}/print`} target="_blank" rel="noreferrer">
                                <Printer className="mr-1.5 h-3.5 w-3.5" />
                                Print Pass
                            </a>
                        </Button>
                        {gatePass.status === 'pending_hod' && can.approve && (
                            <Button size="sm" onClick={() => postAction(`/gate-pass/${gatePass.id}/approve`, 'HOD Approve')}>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                HOD Approve
                            </Button>
                        )}
                        {gatePass.status === 'pending_store' && can.authorize && (
                            <Button size="sm" onClick={() => postAction(`/gate-pass/${gatePass.id}/authorize`, 'Store Authorize')}>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                Store Authorize
                            </Button>
                        )}
                        {gatePass.status === 'pending_security' && can.verify && (
                            <Button size="sm" onClick={() => postAction(`/gate-pass/${gatePass.id}/verify`, 'Security Verify')}>
                                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                Allow Exit / Verify
                            </Button>
                        )}
                        {['pending_hod', 'pending_store', 'pending_security'].includes(gatePass.status) &&
                            (can.approve || can.authorize || can.verify) && (
                                <Button size="sm" variant="destructive" onClick={() => postAction(`/gate-pass/${gatePass.id}/reject`, 'Reject')}>
                                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                    Reject
                                </Button>
                            )}
                        {isRejected && can.edit && (
                            <Button size="sm" variant="outline" onClick={() => postAction(`/gate-pass/${gatePass.id}/resubmit`, 'Resubmit')}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Resubmit
                            </Button>
                        )}
                        {gatePass.status === 'pending_hod' && can.edit && (
                            <Button size="sm" variant="outline" onClick={() => postAction(`/gate-pass/${gatePass.id}/cancel`, 'Cancel')}>
                                <Ban className="mr-1.5 h-3.5 w-3.5" />
                                Cancel
                            </Button>
                        )}
                    </div>
                </div>

                {/* Metadata & Locations Card */}
                <Card>
                    <CardContent className="grid gap-4 p-4 sm:grid-cols-4">
                        <div>
                            <p className="text-[11px] font-medium uppercase text-muted-foreground">Gate Pass Creator</p>
                            <p className="mt-1 text-sm font-medium">{gatePass.requester?.name ?? '—'}</p>
                            <p className="text-xs text-muted-foreground">{gatePass.requester?.email ?? ''}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium uppercase text-muted-foreground">Department</p>
                            <p className="mt-1 text-sm font-medium">{gatePass.department?.name ?? '—'}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium uppercase text-muted-foreground">Type & Return</p>
                            <div className="mt-1 flex items-center gap-1.5">
                                <Badge variant="outline" className="uppercase">{gatePass.type}</Badge>
                                <Badge variant="secondary" className="capitalize">{gatePass.return_type}</Badge>
                            </div>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium uppercase text-muted-foreground">Expected Return</p>
                            <p className="mt-1 text-sm font-medium">{gatePass.expected_return_date || '—'}</p>
                        </div>
                        <div className="sm:col-span-4 border-t pt-3">
                            <p className="text-[11px] font-medium uppercase text-muted-foreground">Purpose / Reason</p>
                            <p className="mt-1 text-sm">{gatePass.purpose}</p>
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-2 rounded-md border bg-muted/30 p-2.5 text-xs">
                            <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span>
                                <strong>From:</strong> {gatePass.from_location || '—'} → <strong>To:</strong> {gatePass.to_location || '—'}
                            </span>
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-2 rounded-md border bg-muted/30 p-2.5 text-xs">
                            <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span>
                                <strong>Vehicle:</strong> {gatePass.vehicle_number || '—'} • <strong>Driver:</strong> {gatePass.driver_name || '—'}
                            </span>
                        </div>
                    </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-sm">Dispatched Items</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <table className="w-full text-xs">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        <th className="px-3 py-2 text-left">Item</th>
                                        <th className="px-3 py-2 text-left">Qty</th>
                                        <th className="px-3 py-2 text-left">Returned</th>
                                        <th className="px-3 py-2 text-left">Serial #</th>
                                        <th className="px-3 py-2 text-left">Condition</th>
                                        {gatePass.return_type === 'returnable' && gatePass.status === 'verified' && (
                                            <th className="px-3 py-2 text-left">Return Now</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {(gatePass.items ?? []).map((item) => (
                                        <tr key={item.id}>
                                            <td className="px-3 py-2 font-medium">{item.item_name}</td>
                                            <td className="px-3 py-2">
                                                {item.quantity} {item.unit || ''}
                                            </td>
                                            <td className="px-3 py-2">{item.returned_quantity}</td>
                                            <td className="px-3 py-2">{item.serial_number || item.asset_tag || '—'}</td>
                                            <td className="px-3 py-2">{item.condition || 'Good'}</td>
                                            {gatePass.return_type === 'returnable' && gatePass.status === 'verified' && (
                                                <td className="px-3 py-2">
                                                    <Input
                                                        type="number"
                                                        className="h-7 w-20 text-xs"
                                                        value={returnQtys[item.id] ?? ''}
                                                        onChange={(e) => setReturnQtys({ ...returnQtys, [item.id]: e.target.value })}
                                                    />
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {gatePass.return_type === 'returnable' && gatePass.status === 'verified' && (
                                <div className="flex justify-end border-t p-3">
                                    <Button size="sm" onClick={submitReturn}>
                                        Record Return
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <div className="space-y-4">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-sm">Action Remarks</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                <Input
                                    placeholder="Approval / Action remarks..."
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm">Attachments</CardTitle>
                                <label className="cursor-pointer">
                                    <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                                    <span className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                                        <Upload className="h-3 w-3" />
                                        {uploading ? 'Uploading...' : 'Upload'}
                                    </span>
                                </label>
                            </CardHeader>
                            <CardContent className="space-y-1.5 text-xs">
                                {(gatePass.attachments ?? []).length === 0 ? (
                                    <p className="text-muted-foreground">No attachments uploaded.</p>
                                ) : (
                                    (gatePass.attachments ?? []).map((att) => (
                                        <div key={att.id} className="flex items-center justify-between rounded border px-2 py-1.5">
                                            <span className="flex items-center gap-1.5 truncate">
                                                <Paperclip className="h-3 w-3 shrink-0 text-muted-foreground" />
                                                <span className="truncate">{att.filename}</span>
                                            </span>
                                            <a
                                                href={`/gate-pass/attachments/${att.id}/download`}
                                                className="text-primary hover:underline"
                                                title="Download"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                            </a>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-sm">Approval History</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {(gatePass.approval_logs ?? []).map((log) => (
                                    <div key={log.id} className="border-l-2 border-primary/40 pl-2.5">
                                        <div className="font-medium capitalize">
                                            {log.action.replaceAll('_', ' ')} • {log.user?.name ?? 'System'}
                                        </div>
                                        {log.remarks && <div className="text-muted-foreground">{log.remarks}</div>}
                                        <div className="text-[10px] text-muted-foreground">
                                            {new Date(log.created_at).toLocaleString()}
                                        </div>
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
