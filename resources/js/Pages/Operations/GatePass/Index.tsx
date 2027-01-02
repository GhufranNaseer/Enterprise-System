import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/UserSelectWithAvatar';
import { BarChart3, Eye, Pencil, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { GatePassItemRow, GatePassRecord } from './types';

interface Props {
    gatePasses: { data: GatePassRecord[]; current_page: number; last_page: number; total: number };
    kpis: { total: number; pending: number; open: number; completed: number; rejected: number };
    filters: Record<string, string>;
    can: { add: boolean; edit: boolean; delete: boolean; reports: boolean };
    options?: {
        departments: { id: number; name: string }[];
        nextNumberOut?: string;
        nextNumberIn?: string;
    };
}

export default function GatePassIndex({ gatePasses, kpis, filters, can, options }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [type, setType] = useState(filters.type || 'all');
    const [createOpen, setCreateOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState({
        request_date: new Date().toISOString().slice(0, 10),
        expected_return_date: '',
        type: 'out',
        return_type: 'returnable',
        department_id: '',
        purpose: '',
        from_location: '',
        to_location: '',
        vehicle_number: '',
        driver_name: '',
    });
    const [items, setItems] = useState<GatePassItemRow[]>([{ item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }]);

    const applyFilter = (next: Record<string, string | number> = {}) => {
        router.get('/gate-pass', { search, status, type, ...next }, { preserveState: true, preserveScroll: true, only: ['gatePasses', 'filters'] });
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        const payload = {
            ...form,
            department_id: form.department_id ? Number(form.department_id) : null,
            expected_return_date: form.return_type === 'returnable' ? form.expected_return_date || null : null,
            items,
        };
        if (editingId) {
            router.put(`/gate-pass/${editingId}`, payload, {
                preserveScroll: true,
                onSuccess: () => {
                    setCreateOpen(false);
                    setEditingId(null);
                    setItems([{ item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }]);
                },
            });
            return;
        }
        router.post('/gate-pass', payload, {
            preserveScroll: true,
            onSuccess: () => {
                setCreateOpen(false);
                setItems([{ item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }]);
            },
        });
    };

    return (
        <AppLayout title="Gate Pass">
            <Head title="Gate Pass" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight">Gate Pass Management</h1>
                        <p className="text-xs text-muted-foreground">Inward/Outward material movement, multi-stage approvals, and returns.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {can.reports && (
                            <Link href="/gate-pass/reports"><Button variant="outline" size="sm"><BarChart3 className="h-4 w-4 mr-1" /> Reports</Button></Link>
                        )}
                        {can.add && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setEditingId(null);
                                    setForm({
                                        request_date: new Date().toISOString().slice(0, 10),
                                        expected_return_date: '',
                                        type: 'out',
                                        return_type: 'returnable',
                                        department_id: '',
                                        purpose: '',
                                        from_location: '',
                                        to_location: '',
                                        vehicle_number: '',
                                        driver_name: '',
                                    });
                                    setItems([{ item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }]);
                                    setCreateOpen(true);
                                }}
                            >
                                <Plus className="h-4 w-4 mr-1" /> New Gate Pass
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card className="cursor-pointer hover:border-primary/50" onClick={() => { setStatus('all'); applyFilter({ status: 'all', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{kpis.total}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50" onClick={() => { setStatus('pending_hod'); applyFilter({ status: 'pending_hod', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Pending</p><p className="text-xl font-bold text-amber-600">{kpis.pending}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50" onClick={() => { setStatus('open'); applyFilter({ status: 'open', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Open (Out)</p><p className="text-xl font-bold text-blue-600">{kpis.open}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50" onClick={() => { setStatus('completed'); applyFilter({ status: 'completed', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Completed</p><p className="text-xl font-bold text-emerald-600">{kpis.completed}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50" onClick={() => { setStatus('rejected'); applyFilter({ status: 'rejected', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Rejected</p><p className="text-xl font-bold text-red-600">{kpis.rejected}</p></CardContent></Card>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                        <Input className="pl-8 w-56" placeholder="Search GP #, purpose, requester..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilter({ page: 1 })} />
                    </div>
                    <Select value={status} onValueChange={(v) => { setStatus(v); applyFilter({ status: v, page: 1 }); }}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="pending_hod">Pending HOD</SelectItem>
                            <SelectItem value="pending_store">Pending Store</SelectItem>
                            <SelectItem value="pending_security">Pending Security</SelectItem>
                            <SelectItem value="open">Open</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select value={type} onValueChange={(v) => { setType(v); applyFilter({ type: v, page: 1 }); }}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            <SelectItem value="out">Outward</SelectItem>
                            <SelectItem value="in">Inward</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => applyFilter({ page: 1 })}>Filter</Button>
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
                                    <th className="p-3">Items</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {gatePasses.data.map((gp) => (
                                    <tr key={gp.id} className="border-b last:border-0 hover:bg-muted/40">
                                        <td className="p-3 font-mono text-xs font-medium">
                                            <Link href={`/gate-pass/${gp.id}`} className="text-primary hover:underline">{gp.request_number}</Link>
                                        </td>
                                        <td className="p-3 text-xs">{gp.request_date}</td>
                                        <td className="p-3">
                                            <div className="flex items-center gap-2">
                                                <UserAvatar user={gp.requester} size="sm" />
                                                <span className="text-xs font-medium">{gp.requester?.name || '-'}</span>
                                            </div>
                                        </td>
                                        <td className="p-3 text-xs"><Badge variant="outline">{gp.type.toUpperCase()} • {gp.return_type}</Badge></td>
                                        <td className="p-3 text-xs">{gp.items_count ?? 0}</td>
                                        <td className="p-3"><Badge variant="secondary">{gp.status}</Badge></td>
                                        <td className="p-3 text-right space-x-1">
                                            <Link href={`/gate-pass/${gp.id}`}><Button size="sm" variant="ghost"><Eye className="h-3.5 w-3.5" /></Button></Link>
                                            {can.edit && ['pending_hod', 'rejected_hod', 'rejected_store', 'rejected_security'].includes(gp.status) && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => {
                                                        setEditingId(gp.id);
                                                        setForm({
                                                            request_date: gp.request_date,
                                                            expected_return_date: gp.expected_return_date || '',
                                                            type: gp.type,
                                                            return_type: gp.return_type,
                                                            department_id: gp.department_id ? String(gp.department_id) : '',
                                                            purpose: gp.purpose,
                                                            from_location: gp.from_location || '',
                                                            to_location: gp.to_location || '',
                                                            vehicle_number: gp.vehicle_number || '',
                                                            driver_name: gp.driver_name || '',
                                                        });
                                                        setItems(
                                                            gp.items && gp.items.length > 0
                                                                ? gp.items
                                                                : [{ item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }],
                                                        );
                                                        setCreateOpen(true);
                                                    }}
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                            <Link href={`/gate-pass/${gp.id}/print`}><Button size="sm" variant="ghost"><Printer className="h-3.5 w-3.5" /></Button></Link>
                                            {can.delete && (
                                                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/gate-pass/${gp.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6">
                        <DialogHeader className="pb-3 border-b">
                            <DialogTitle>{editingId ? 'Edit Gate Pass' : 'Create Gate Pass'}</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleCreate} className="space-y-4 pt-3">
                            {!editingId && (
                                <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs flex items-center justify-between">
                                    <span className="text-muted-foreground">Request Number (Auto)</span>
                                    <span className="font-mono font-semibold">
                                        {form.type === 'in' ? (options?.nextNumberIn || 'GP-IN-AUTO') : (options?.nextNumberOut || 'GP-OUT-AUTO')}
                                    </span>
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <Input type="date" value={form.request_date} onChange={(e) => setForm({ ...form, request_date: e.target.value })} required />
                                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="out">Outward</SelectItem>
                                        <SelectItem value="in">Inward</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={form.return_type} onValueChange={(v) => setForm({ ...form, return_type: v })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="returnable">Returnable</SelectItem>
                                        <SelectItem value="non-returnable">Non-Returnable</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Combobox
                                    value={form.department_id}
                                    onValueChange={(v) => setForm({ ...form, department_id: v })}
                                    options={(options?.departments ?? []).map((d) => ({
                                        value: String(d.id),
                                        label: d.name,
                                    }))}
                                    placeholder="Department"
                                    searchPlaceholder="Search department..."
                                />
                            </div>
                            {form.return_type === 'returnable' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[11px] font-medium text-muted-foreground">Expected Return Date</label>
                                        <Input
                                            type="date"
                                            value={form.expected_return_date}
                                            onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })}
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <Input placeholder="From Location" value={form.from_location} onChange={(e) => setForm({ ...form, from_location: e.target.value })} />
                                <Input placeholder="To Location" value={form.to_location} onChange={(e) => setForm({ ...form, to_location: e.target.value })} />
                                <Input placeholder="Vehicle #" value={form.vehicle_number} onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })} />
                                <Input placeholder="Driver Name" value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} />
                            </div>
                            <Textarea placeholder="Purpose *" rows={2} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} required />

                            <div className="space-y-2 border-t pt-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">Items *</span>
                                    <Button type="button" size="sm" variant="outline" onClick={() => setItems([...items, { item_name: '', quantity: 1, unit: 'pcs', serial_number: '' }])}>+ Add Item</Button>
                                </div>
                                {items.map((it, idx) => (
                                    <div key={idx} className="grid grid-cols-1 md:grid-cols-4 gap-2">
                                        <Input placeholder="Item Name *" value={it.item_name} onChange={(e) => { const n = [...items]; n[idx].item_name = e.target.value; setItems(n); }} required />
                                        <Input type="number" step="0.01" placeholder="Qty *" value={it.quantity} onChange={(e) => { const n = [...items]; n[idx].quantity = e.target.value; setItems(n); }} required />
                                        <Input placeholder="Unit" value={it.unit || ''} onChange={(e) => { const n = [...items]; n[idx].unit = e.target.value; setItems(n); }} />
                                        <Input placeholder="Serial #" value={it.serial_number || ''} onChange={(e) => { const n = [...items]; n[idx].serial_number = e.target.value; setItems(n); }} />
                                    </div>
                                ))}
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t">
                                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                                <Button type="submit">Submit Gate Pass</Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
