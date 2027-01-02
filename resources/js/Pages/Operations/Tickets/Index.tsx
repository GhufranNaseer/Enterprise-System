import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Search, Settings } from 'lucide-react';
import { TicketItem, TicketOptions } from './types';

interface Props {
    tickets: { data: TicketItem[]; current_page: number; last_page: number; total: number };
    kpis: { total: number; open: number; pending: number; resolved: number; closed: number };
    filters: Record<string, string>;
    can: { add: boolean; edit: boolean; delete: boolean; settings: boolean; reminder: boolean };
    options?: TicketOptions;
}

export default function TicketsIndex({ tickets, kpis, filters, can, options }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [priority, setPriority] = useState(filters.priority || 'all');
    const [selected, setSelected] = useState<number[]>([]);
    const [bulkAction, setBulkAction] = useState('closed');
    const [createOpen, setCreateOpen] = useState(false);
    const [form, setForm] = useState({ subject: '', description: '', priority: 'medium', agent_id: '', type_id: '', channel_id: '', group_id: '' });

    const applyFilter = (next: Record<string, string | number> = {}) => {
        router.get('/tickets', {
            search, status, priority, ...next,
        }, { preserveState: true, preserveScroll: true, only: ['tickets', 'filters'] });
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/tickets', {
            ...form,
            agent_id: form.agent_id ? Number(form.agent_id) : null,
            type_id: form.type_id ? Number(form.type_id) : null,
            channel_id: form.channel_id ? Number(form.channel_id) : null,
            group_id: form.group_id ? Number(form.group_id) : null,
        }, {
            preserveScroll: true,
            onSuccess: () => { setCreateOpen(false); setForm({ subject: '', description: '', priority: 'medium', agent_id: '', type_id: '', channel_id: '', group_id: '' }); },
        });
    };

    const statusBadge = (s: string) => {
        if (s === 'open') return 'default';
        if (s === 'pending') return 'secondary';
        if (s === 'resolved') return 'outline';
        return 'destructive';
    };

    return (
        <AppLayout title="Tickets">
            <Head title="Tickets" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight">Support Tickets</h1>
                        <p className="text-xs text-muted-foreground">Manage customer and internal support tickets.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {can.settings && (
                            <Link href="/tickets/settings">
                                <Button variant="outline" size="sm"><Settings className="h-4 w-4 mr-1" /> Ticket Settings</Button>
                            </Link>
                        )}
                        {can.add && (
                            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 mr-1" /> Create Ticket</Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{kpis.total}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Open</p><p className="text-xl font-bold text-blue-600">{kpis.open}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Pending</p><p className="text-xl font-bold text-amber-600">{kpis.pending}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Resolved</p><p className="text-xl font-bold text-emerald-600">{kpis.resolved}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Closed</p><p className="text-xl font-bold text-muted-foreground">{kpis.closed}</p></CardContent></Card>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                            <Input className="pl-8 w-56" placeholder="Search #, subject, requester..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilter({ page: 1 })} />
                        </div>
                        <Select value={status} onValueChange={(v) => { setStatus(v); applyFilter({ status: v, page: 1 }); }}>
                            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="open">Open</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="resolved">Resolved</SelectItem>
                                <SelectItem value="closed">Closed</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={priority} onValueChange={(v) => { setPriority(v); applyFilter({ priority: v, page: 1 }); }}>
                            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priority</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" size="sm" onClick={() => applyFilter({ page: 1 })}>Filter</Button>
                    </div>

                    {selected.length > 0 && (
                        <div className="flex items-center gap-2">
                            <Select value={bulkAction} onValueChange={setBulkAction}>
                                <SelectTrigger className="w-32 h-8"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="open">Mark Open</SelectItem>
                                    <SelectItem value="pending">Mark Pending</SelectItem>
                                    <SelectItem value="resolved">Mark Resolved</SelectItem>
                                    <SelectItem value="closed">Mark Closed</SelectItem>
                                    {can.delete && <SelectItem value="delete">Delete</SelectItem>}
                                </SelectContent>
                            </Select>
                            <Button size="sm" onClick={() => router.post('/tickets/quick-action', { ids: selected, action: bulkAction }, { preserveScroll: true, onSuccess: () => setSelected([]) })}>
                                Apply ({selected.length})
                            </Button>
                        </div>
                    )}
                </div>

                <Card>
                    <CardContent className="p-0 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="p-3 w-8"></th>
                                    <th className="p-3">Ticket #</th>
                                    <th className="p-3">Subject</th>
                                    <th className="p-3">Requester</th>
                                    <th className="p-3">Agent</th>
                                    <th className="p-3">Priority</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3 text-right">Replies</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tickets.data.map((t) => (
                                    <tr key={t.id} className="border-b last:border-0 hover:bg-muted/40">
                                        <td className="p-3">
                                            <Checkbox checked={selected.includes(t.id)} onCheckedChange={(c) => setSelected(c ? [...selected, t.id] : selected.filter((x) => x !== t.id))} />
                                        </td>
                                        <td className="p-3 font-mono text-xs">{t.ticket_number || `#${t.id}`}</td>
                                        <td className="p-3 font-medium">
                                            <Link href={`/tickets/${t.id}`} className="hover:underline text-primary">{t.subject}</Link>
                                        </td>
                                        <td className="p-3 text-xs">{t.requester?.name || '-'}</td>
                                        <td className="p-3 text-xs">{t.agent?.name || 'Unassigned'}</td>
                                        <td className="p-3"><Badge variant="outline">{t.priority}</Badge></td>
                                        <td className="p-3"><Badge variant={statusBadge(t.status)}>{t.status}</Badge></td>
                                        <td className="p-3 text-right text-xs">{t.replies_count ?? 0}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {tickets.last_page > 1 && (
                            <div className="flex items-center justify-between px-3 py-2 border-t text-xs text-muted-foreground">
                                <span>Page {tickets.current_page} of {tickets.last_page} ({tickets.total} total)</span>
                                <div className="flex items-center gap-1">
                                    <Button size="sm" variant="outline" disabled={tickets.current_page <= 1} onClick={() => applyFilter({ page: tickets.current_page - 1 })}>Prev</Button>
                                    <Button size="sm" variant="outline" disabled={tickets.current_page >= tickets.last_page} onClick={() => applyFilter({ page: tickets.current_page + 1 })}>Next</Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Create Ticket</DialogTitle></DialogHeader>
                        <form onSubmit={handleCreate} className="space-y-3">
                            <Input placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
                            <Textarea placeholder="Description *" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
                            <div className="grid grid-cols-2 gap-2">
                                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                                    <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="low">Low</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="urgent">Urgent</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={form.agent_id} onValueChange={(v) => setForm({ ...form, agent_id: v })}>
                                    <SelectTrigger><SelectValue placeholder="Assign Agent" /></SelectTrigger>
                                    <SelectContent>
                                        {(options?.employees ?? []).map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                                <Button type="submit">Create Ticket</Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
