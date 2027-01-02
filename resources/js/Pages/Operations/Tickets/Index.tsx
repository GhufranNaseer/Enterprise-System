import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FileUpload } from '@/components/ui/file-upload';
import { MultiSelect } from '@/components/ui/multi-select';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { TagInput } from '@/components/ui/tag-input';
import { UserAvatar, UserSelectWithAvatar } from '@/components/UserSelectWithAvatar';
import { Download, Eye, FileText, MoreVertical, Plus, Search, Settings, Trash2 } from 'lucide-react';
import { TicketItem, TicketOptions } from './types';

interface Props {
    tickets: { data: TicketItem[]; current_page: number; last_page: number; total: number };
    kpis: { total: number; open: number; pending: number; resolved: number; closed: number; cc?: number };
    filters: Record<string, string>;
    can: { add: boolean; edit: boolean; delete: boolean; settings: boolean; reminder: boolean };
    options?: TicketOptions;
}

const statusDot: Record<string, string> = {
    open: 'bg-red-500',
    pending: 'bg-amber-500',
    resolved: 'bg-emerald-500',
    closed: 'bg-blue-500',
};

export default function TicketsIndex({ tickets, kpis, filters, can, options }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'hide_closed');
    const [priority, setPriority] = useState(filters.priority || 'all');
    const [agentId, setAgentId] = useState(filters.agentId || 'all');
    const [groupId, setGroupId] = useState(filters.groupId || 'all');
    const [typeId, setTypeId] = useState(filters.typeId || 'all');
    const [channelId, setChannelId] = useState(filters.channelId || 'all');
    const [dateFrom, setDateFrom] = useState(filters.dateFrom || '');
    const [dateTo, setDateTo] = useState(filters.dateTo || '');
    const [selected, setSelected] = useState<number[]>([]);
    const [bulkAction, setBulkAction] = useState('closed');
    const [createOpen, setCreateOpen] = useState(false);
    const [form, setForm] = useState({ requester_type: 'employee', subject: '', description: '', priority: 'medium', user_id: '', agent_id: '', cc_users: [] as number[], type_id: '', channel_id: '', group_id: '', tags: '' });
    const [createFile, setCreateFile] = useState<File | null>(null);

    const applyFilter = (next: Record<string, string | number> = {}) => {
        router.get('/tickets', {
            search, status, priority, agent_id: agentId, group_id: groupId, type_id: typeId, channel_id: channelId, date_from: dateFrom, date_to: dateTo, ...next,
        }, { preserveState: true, preserveScroll: true, only: ['tickets', 'filters'] });
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/tickets', {
            ...form,
            file: createFile,
            user_id: form.user_id ? Number(form.user_id) : null,
            agent_id: form.agent_id ? Number(form.agent_id) : null,
            type_id: form.type_id ? Number(form.type_id) : null,
            channel_id: form.channel_id ? Number(form.channel_id) : null,
            group_id: form.group_id ? Number(form.group_id) : null,
        }, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => { setCreateOpen(false); setCreateFile(null); setForm({ requester_type: 'employee', subject: '', description: '', priority: 'medium', user_id: '', agent_id: '', cc_users: [], type_id: '', channel_id: '', group_id: '', tags: '' }); },
        });
    };

    const pages: number[] = [];
    for (let i = Math.max(1, tickets.current_page - 2); i <= Math.min(tickets.last_page, tickets.current_page + 2); i++) pages.push(i);

    return (
        <AppLayout title="Tickets">
            <Head title="Tickets" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight">Support Tickets</h1>
                        <p className="text-xs text-muted-foreground">Manage customer and internal support tickets.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {can.settings && (
                            <Link href="/tickets/settings">
                                <Button variant="outline" size="sm"><Settings className="h-4 w-4 mr-1" /> Ticket Settings</Button>
                            </Link>
                        )}
                        <Link href="/tickets/settings">
                            <Button variant="outline" size="sm"><FileText className="h-4 w-4 mr-1" /> Ticket Form</Button>
                        </Link>
                        <a href="/tickets/export">
                            <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-1" /> Export</Button>
                        </a>
                        {can.add && (
                            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 mr-1" /> Create Ticket</Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { setStatus('all'); applyFilter({ status: 'all', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{kpis.total}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { setStatus('closed'); applyFilter({ status: 'closed', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Closed</p><p className="text-xl font-bold text-muted-foreground">{kpis.closed}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { setStatus('open'); applyFilter({ status: 'open', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Open</p><p className="text-xl font-bold text-red-600">{kpis.open}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { setStatus('pending'); applyFilter({ status: 'pending', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Pending</p><p className="text-xl font-bold text-amber-600">{kpis.pending}</p></CardContent></Card>
                    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { setStatus('resolved'); applyFilter({ status: 'resolved', page: 1 }); }}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Resolved</p><p className="text-xl font-bold text-emerald-600">{kpis.resolved}</p></CardContent></Card>
                    <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">CC Tickets</p><p className="text-xl font-bold text-blue-600">{kpis.cc ?? 0}</p></CardContent></Card>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                            <Input className="pl-8 w-48" placeholder="Search #, subject..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilter({ page: 1 })} />
                        </div>
                        <Input type="date" className="w-36" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); applyFilter({ date_from: e.target.value, page: 1 }); }} />
                        <Input type="date" className="w-36" value={dateTo} onChange={(e) => { setDateTo(e.target.value); applyFilter({ date_to: e.target.value, page: 1 }); }} />
                        <Select value={status} onValueChange={(v) => { setStatus(v); applyFilter({ status: v, page: 1 }); }}>
                            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="hide_closed">Hide Closed / Resolved</SelectItem>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="open">Open</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="resolved">Resolved</SelectItem>
                                <SelectItem value="closed">Closed</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={priority} onValueChange={(v) => { setPriority(v); applyFilter({ priority: v, page: 1 }); }}>
                            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Priority</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="w-44">
                            <Combobox
                                value={agentId}
                                onValueChange={(v) => {
                                    const next = v || 'all';
                                    setAgentId(next);
                                    applyFilter({ agent_id: next, page: 1 });
                                }}
                                options={[
                                    { value: 'all', label: 'All Agents' },
                                    ...(options?.employees ?? []).map((e) => ({
                                        value: String(e.id),
                                        label: e.name,
                                        avatar: e.image_url,
                                        initials: e.initials,
                                    })),
                                ]}
                                placeholder="All Agents"
                                searchPlaceholder="Search agent..."
                            />
                        </div>
                        <div className="w-40">
                            <Combobox
                                value={groupId}
                                onValueChange={(v) => {
                                    const next = v || 'all';
                                    setGroupId(next);
                                    applyFilter({ group_id: next, page: 1 });
                                }}
                                options={[
                                    { value: 'all', label: 'All Groups' },
                                    ...(options?.groups ?? []).map((g) => ({ value: String(g.id), label: g.group_name })),
                                ]}
                                placeholder="All Groups"
                                searchPlaceholder="Search group..."
                            />
                        </div>
                        <div className="w-40">
                            <Combobox
                                value={typeId}
                                onValueChange={(v) => {
                                    const next = v || 'all';
                                    setTypeId(next);
                                    applyFilter({ type_id: next, page: 1 });
                                }}
                                options={[
                                    { value: 'all', label: 'All Types' },
                                    ...(options?.types ?? []).map((t) => ({ value: String(t.id), label: t.type })),
                                ]}
                                placeholder="All Types"
                                searchPlaceholder="Search type..."
                            />
                        </div>
                        <div className="w-40">
                            <Combobox
                                value={channelId}
                                onValueChange={(v) => {
                                    const next = v || 'all';
                                    setChannelId(next);
                                    applyFilter({ channel_id: next, page: 1 });
                                }}
                                options={[
                                    { value: 'all', label: 'All Channels' },
                                    ...(options?.channels ?? []).map((c) => ({ value: String(c.id), label: c.channel_name })),
                                ]}
                                placeholder="All Channels"
                                searchPlaceholder="Search channel..."
                            />
                        </div>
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
                                    <th className="p-3">Requested On</th>
                                    <th className="p-3">Others</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tickets.data.map((t) => (
                                    <tr key={t.id} className="border-b last:border-0 hover:bg-muted/40">
                                        <td className="p-3">
                                            <Checkbox checked={selected.includes(t.id)} onCheckedChange={(c) => setSelected(c ? [...selected, t.id] : selected.filter((x) => x !== t.id))} />
                                        </td>
                                        <td className="p-3 font-mono text-xs">{t.ticket_number || `#${t.id}`}</td>
                                        <td className="p-3">
                                            <Link href={`/tickets/${t.id}`} className="font-medium hover:underline text-primary block">{t.subject}</Link>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                {(t.replies_count ?? 0) <= 1 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">New</Badge>}
                                                {(t.replies_count ?? 0) > 1 && <Badge variant="outline" className="text-[10px] px-1.5 py-0">New response</Badge>}
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <div className="flex items-center gap-2">
                                                <div className="h-7 w-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                                                    {(t.requester?.name || 'U').slice(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="text-xs font-medium">{t.requester?.name || '-'}</div>
                                                    <div className="text-[11px] text-muted-foreground">{t.requester?.email || ''}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-3 text-xs text-muted-foreground">{t.created_at?.slice(0, 16).replace('T', ' ')}</td>
                                        <td className="p-3 text-xs space-y-0.5">
                                            <div>Agent: <span className="font-medium">{t.agent?.name || 'Unassigned'}</span></div>
                                            <div className="text-muted-foreground">Priority: {t.priority}</div>
                                        </td>
                                        <td className="p-3">
                                            <Select value={t.status} disabled={!can.edit} onValueChange={(v) => router.post(`/tickets/${t.id}/update-meta`, { status: v }, { preserveScroll: true, only: ['tickets'] })}>
                                                <SelectTrigger className="w-28 h-8 text-xs">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="open"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-500" />Open</span></SelectItem>
                                                    <SelectItem value="pending"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-amber-500" />Pending</span></SelectItem>
                                                    <SelectItem value="resolved"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500" />Resolved</span></SelectItem>
                                                    <SelectItem value="closed"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-500" />Closed</span></SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </td>
                                        <td className="p-3 text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button size="sm" variant="ghost"><MoreVertical className="h-4 w-4" /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => router.visit(`/tickets/${t.id}`)}>
                                                        <Eye className="h-3.5 w-3.5 mr-2" /> View
                                                    </DropdownMenuItem>
                                                    {can.edit && (
                                                        <DropdownMenuItem onClick={() => router.post(`/tickets/${t.id}/update-meta`, { status: 'closed' }, { preserveScroll: true, only: ['tickets'] })}>
                                                            Close Ticket
                                                        </DropdownMenuItem>
                                                    )}
                                                    {can.delete && (
                                                        <DropdownMenuItem className="text-destructive" onClick={() => router.delete(`/tickets/${t.id}`)}>
                                                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                                                        </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {tickets.last_page > 1 && (
                            <div className="flex items-center justify-between px-3 py-2 border-t text-xs text-muted-foreground">
                                <span>Page {tickets.current_page} of {tickets.last_page} ({tickets.total} total)</span>
                                <div className="flex items-center gap-1">
                                    <Button size="sm" variant="outline" disabled={tickets.current_page <= 1} onClick={() => applyFilter({ page: tickets.current_page - 1 })}>Prev</Button>
                                    {pages.map((p) => (
                                        <Button key={p} size="sm" variant={p === tickets.current_page ? 'default' : 'outline'} onClick={() => applyFilter({ page: p })}>{p}</Button>
                                    ))}
                                    <Button size="sm" variant="outline" disabled={tickets.current_page >= tickets.last_page} onClick={() => applyFilter({ page: tickets.current_page + 1 })}>Next</Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6">
                        <DialogHeader className="pb-4 border-b"><DialogTitle>Create Ticket</DialogTitle></DialogHeader>
                        <form onSubmit={handleCreate} className="space-y-5 pt-4">
                            <div className="space-y-4">
                                <h3 className="text-sm font-semibold">Ticket Details</h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Requester</label>
                                        <div className="flex items-center gap-4 h-9 text-xs">
                                            <label className="flex items-center gap-1.5 cursor-pointer">
                                                <input type="radio" name="requester_type" checked={form.requester_type === 'client'} onChange={() => setForm({ ...form, requester_type: 'client' })} /> Client
                                            </label>
                                            <label className="flex items-center gap-1.5 cursor-pointer">
                                                <input type="radio" name="requester_type" checked={form.requester_type === 'employee'} onChange={() => setForm({ ...form, requester_type: 'employee' })} /> Employee
                                            </label>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Requester Name *</label>
                                        <Combobox
                                            value={form.user_id}
                                            onValueChange={(v) => setForm({ ...form, user_id: v })}
                                            options={(options?.employees ?? []).map((e) => ({
                                                value: String(e.id),
                                                label: e.name,
                                                sublabel: e.email || undefined,
                                                avatar: e.image_url,
                                                initials: e.initials,
                                            }))}
                                            placeholder="Select Requester"
                                            searchPlaceholder="Search requester..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Assign Group *</label>
                                        <Combobox
                                            value={form.group_id}
                                            onValueChange={(v) => setForm({ ...form, group_id: v })}
                                            options={(options?.groups ?? []).map((g) => ({
                                                value: String(g.id),
                                                label: g.group_name,
                                            }))}
                                            placeholder="Select Group"
                                            searchPlaceholder="Search group..."
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Agent</label>
                                        <Combobox
                                            value={form.agent_id}
                                            onValueChange={(v) => setForm({ ...form, agent_id: v })}
                                            options={(options?.employees ?? []).map((e) => ({
                                                value: String(e.id),
                                                label: e.name,
                                                sublabel: e.email || undefined,
                                                avatar: e.image_url,
                                                initials: e.initials,
                                            }))}
                                            placeholder="Select Agent"
                                            searchPlaceholder="Search agent..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">CC Users</label>
                                        <MultiSelect
                                            options={(options?.employees ?? []).map((e) => ({
                                                value: String(e.id),
                                                label: e.name,
                                                sublabel: e.email || undefined,
                                                avatar: e.image_url,
                                                initials: e.initials,
                                            }))}
                                            value={form.cc_users.map(String)}
                                            onChange={(vals) => setForm({ ...form, cc_users: vals.map(Number) })}
                                            placeholder="Select CC users..."
                                            searchPlaceholder="Search employee..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs text-muted-foreground block mb-1.5">Ticket Subject *</label>
                                    <Input placeholder="Ticket Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
                                </div>
                                <div>
                                    <label className="text-xs text-muted-foreground block mb-1.5">Description *</label>
                                    <RichTextEditor
                                        value={form.description}
                                        onChange={(html) => setForm({ ...form, description: html })}
                                        placeholder="Describe the issue..."
                                    />
                                </div>
                                <div>
                                    <label className="text-xs text-muted-foreground block mb-1.5">Upload File</label>
                                    <FileUpload
                                        files={createFile ? [createFile] : []}
                                        onChange={(files) => setCreateFile(files[0] ?? null)}
                                        multiple={false}
                                        hint="Attach screenshot or document (optional)"
                                    />
                                </div>
                            </div>

                            <div className="space-y-4 pt-4 border-t">
                                <h3 className="text-sm font-semibold">Other Details</h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Priority</label>
                                        <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="low">Low</SelectItem>
                                                <SelectItem value="medium">Medium</SelectItem>
                                                <SelectItem value="high">High</SelectItem>
                                                <SelectItem value="urgent">Urgent</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Type</label>
                                        <Combobox
                                            value={form.type_id}
                                            onValueChange={(v) => setForm({ ...form, type_id: v })}
                                            options={(options?.types ?? []).map((t) => ({
                                                value: String(t.id),
                                                label: t.type,
                                            }))}
                                            placeholder="Select Type"
                                            searchPlaceholder="Search type..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground block mb-1.5">Channel Name</label>
                                        <Combobox
                                            value={form.channel_id}
                                            onValueChange={(v) => setForm({ ...form, channel_id: v })}
                                            options={(options?.channels ?? []).map((c) => ({
                                                value: String(c.id),
                                                label: c.channel_name,
                                            }))}
                                            placeholder="Select Channel"
                                            searchPlaceholder="Search channel..."
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs text-muted-foreground block mb-1.5">Tags</label>
                                    <TagInput
                                        value={form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : []}
                                        onChange={(tags) => setForm({ ...form, tags: tags.join(', ') })}
                                        placeholder="Type tag and press Enter..."
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-4 border-t">
                                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                                <Button type="submit">Save</Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
