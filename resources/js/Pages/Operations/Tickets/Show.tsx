import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Bell, Copy, Download, Send, Trash2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserAvatar, UserSelectWithAvatar } from '@/components/UserSelectWithAvatar';
import { TicketItem, TicketOptions } from './types';

interface Props {
    ticket: TicketItem;
    ccUsersList?: { id: number; name: string; email?: string; image?: string | null }[];
    can: { edit: boolean; delete: boolean; reminder: boolean };
    options?: TicketOptions;
}

const statusDot: Record<string, string> = {
    open: 'bg-red-500',
    pending: 'bg-amber-500',
    resolved: 'bg-emerald-500',
    closed: 'bg-blue-500',
};

export default function TicketShow({ ticket, ccUsersList = [], can, options }: Props) {
    const [message, setMessage] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<string>(ticket.status);
    const [priority, setPriority] = useState<string>(ticket.priority);
    const [agentId, setAgentId] = useState<string>(ticket.agent_id ? String(ticket.agent_id) : '');
    const [groupId, setGroupId] = useState<string>(ticket.group_id ? String(ticket.group_id) : '');
    const [typeId, setTypeId] = useState<string>(ticket.type_id ? String(ticket.type_id) : '');
    const [channelId, setChannelId] = useState<string>(ticket.channel_id ? String(ticket.channel_id) : '');
    const [ccUsers, setCcUsers] = useState<number[]>(ccUsersList.map((u) => u.id));
    const [tagName, setTagName] = useState('');
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);

    const handleReply = (e: React.FormEvent, submitStatus?: string) => {
        e.preventDefault();
        router.post(`/tickets/${ticket.id}/replies`, { message, status: submitStatus || null, file }, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => { setMessage(''); setFile(null); },
        });
    };

    const handleUpdateMeta = () => {
        router.post(`/tickets/${ticket.id}/update-meta`, {
            status,
            priority,
            agent_id: agentId ? Number(agentId) : null,
            cc_users: ccUsers,
            group_id: groupId ? Number(groupId) : null,
            type_id: typeId ? Number(typeId) : null,
            channel_id: channelId ? Number(channelId) : null,
        }, { preserveScroll: true });
    };

    return (
        <AppLayout title={ticket.ticket_number || `Ticket #${ticket.id}`}>
            <Head title={ticket.subject} />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Link href="/tickets"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button></Link>
                        <div>
                            <h1 className="text-lg font-semibold">{ticket.subject}</h1>
                            <p className="text-xs text-muted-foreground">{ticket.ticket_number} • Requested by {ticket.requester?.name || 'Unknown'}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(window.location.href)}>
                            <Copy className="h-3.5 w-3.5 mr-1" /> Copy Ticket Link
                        </Button>
                        {can.reminder && (
                            <Button size="sm" variant="outline" onClick={() => router.post(`/tickets/${ticket.id}/reminder`, {}, { preserveScroll: true })}>
                                <Bell className="h-3.5 w-3.5 mr-1" /> Send Reminder
                            </Button>
                        )}
                        {can.delete && (
                            <Button size="sm" variant="destructive" onClick={() => router.delete(`/tickets/${ticket.id}`)}>
                                <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 space-y-4">
                        {(ticket.replies ?? []).map((r) => (
                            <Card key={r.id}>
                                <CardContent className="p-4 space-y-2">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span className="font-medium text-foreground">{r.user?.name || 'System'}</span>
                                        <div className="flex items-center gap-2">
                                            <span>{r.created_at}</span>
                                            {can.delete && (
                                                <Button size="sm" variant="ghost" className="h-6 px-1.5 text-destructive" onClick={() => router.delete(`/tickets/replies/${r.id}`, { preserveScroll: true })}>
                                                    <Trash2 className="h-3 w-3" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="text-sm prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: r.message }} />
                                    {(r.files ?? []).length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-2">
                                            {r.files!.map((f) => (
                                                <a key={f.id} href={`/tickets/files/${f.id}/download`} className="inline-flex items-center gap-1 text-xs border rounded px-2 py-1 hover:bg-muted">
                                                    <Download className="h-3 w-3" /> {f.filename}
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}

                        <Card>
                            <CardHeader className="pb-2 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-sm">To: {ticket.requester?.name || 'Requester'}</CardTitle>
                                </div>
                                {(options?.templates ?? []).length > 0 && (
                                    <Select onValueChange={(v) => setMessage((prev) => prev ? `${prev}\n${v}` : v)}>
                                        <SelectTrigger className="w-48 h-8 text-xs"><SelectValue placeholder="Apply Template..." /></SelectTrigger>
                                        <SelectContent>
                                            {options!.templates!.map((tpl) => <SelectItem key={tpl.id} value={tpl.reply_text}>{tpl.reply_heading}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleReply} className="space-y-3 relative">
                                    <div className="flex items-center gap-1 border rounded-t-md px-2 py-1 bg-muted/40 text-xs">
                                        <button type="button" className="px-2 py-0.5 rounded hover:bg-muted font-bold" onClick={() => setMessage((m) => `${m}<b></b>`)}>B</button>
                                        <button type="button" className="px-2 py-0.5 rounded hover:bg-muted italic" onClick={() => setMessage((m) => `${m}<i></i>`)}>I</button>
                                        <button type="button" className="px-2 py-0.5 rounded hover:bg-muted underline" onClick={() => setMessage((m) => `${m}<u></u>`)}>U</button>
                                        <button type="button" className="px-2 py-0.5 rounded hover:bg-muted" onClick={() => setMessage((m) => `${m}\n• `)}>• List</button>
                                    </div>
                                    <Textarea
                                        rows={4}
                                        placeholder="Write your reply... (type @ to mention)"
                                        value={message}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setMessage(val);
                                            const m = val.match(/@([A-Za-z0-9_.\-]*)$/);
                                            setMentionQuery(m ? m[1].toLowerCase() : null);
                                        }}
                                        required
                                    />
                                    {mentionQuery !== null && (
                                        <div className="absolute z-20 bottom-12 left-0 w-64 max-h-44 overflow-y-auto rounded-md border bg-popover shadow-md p-1">
                                            {(options?.employees ?? [])
                                                .filter((u) => u.name.toLowerCase().includes(mentionQuery))
                                                .slice(0, 6)
                                                .map((u) => (
                                                    <button
                                                        key={u.id}
                                                        type="button"
                                                        className="w-full flex items-center gap-2 px-2 py-1.5 text-xs hover:bg-muted rounded text-left"
                                                        onClick={() => {
                                                            setMessage(message.replace(/@([A-Za-z0-9_.\-]*)$/, `@${u.name} `));
                                                            setMentionQuery(null);
                                                        }}
                                                    >
                                                        <UserAvatar user={u} size="sm" />
                                                        <span>{u.name}</span>
                                                    </button>
                                                ))}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <input type="file" className="text-xs" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                                        <div className="flex items-center gap-1.5">
                                            <Button type="submit" size="sm"><Send className="h-3.5 w-3.5 mr-1" /> Submit</Button>
                                            <Select onValueChange={(st) => handleReply({ preventDefault: () => {} } as React.FormEvent, st)}>
                                                <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="Submit as..." /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="open">Submit as Open</SelectItem>
                                                    <SelectItem value="pending">Submit as Pending</SelectItem>
                                                    <SelectItem value="resolved">Submit as Resolved</SelectItem>
                                                    <SelectItem value="closed">Submit as Closed</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <Button type="button" size="sm" variant="ghost" onClick={() => { setMessage(''); setFile(null); }}>Cancel</Button>
                                        </div>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="h-fit">
                        <CardContent className="p-4 space-y-3">
                            <Tabs defaultValue="details">
                                <TabsList className="grid grid-cols-3 w-full">
                                    <TabsTrigger value="details">Details</TabsTrigger>
                                    <TabsTrigger value="contact">Contact</TabsTrigger>
                                    <TabsTrigger value="other">Other</TabsTrigger>
                                </TabsList>
                                <TabsContent value="details" className="space-y-3 pt-2">
                            <div>
                                <label className="text-xs text-muted-foreground">Status</label>
                                <Select value={status} onValueChange={setStatus} disabled={!can.edit}>
                                    <SelectTrigger>
                                        <span className="flex items-center gap-2">
                                            <span className={`h-2 w-2 rounded-full ${statusDot[status] || 'bg-blue-500'}`} />
                                            <SelectValue />
                                        </span>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="open"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-500" />Open</span></SelectItem>
                                        <SelectItem value="pending"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-amber-500" />Pending</span></SelectItem>
                                        <SelectItem value="resolved"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500" />Resolved</span></SelectItem>
                                        <SelectItem value="closed"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-500" />Closed</span></SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground">Priority</label>
                                <Select value={priority} onValueChange={setPriority} disabled={!can.edit}>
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
                                <label className="text-xs text-muted-foreground">Assigned Agent</label>
                                <UserSelectWithAvatar users={options?.employees ?? []} value={agentId} onValueChange={setAgentId} placeholder="Unassigned" disabled={!can.edit} />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs text-muted-foreground">CC Users</label>
                                {can.edit && (
                                    <UserSelectWithAvatar
                                        users={(options?.employees ?? []).filter((e) => !ccUsers.includes(e.id))}
                                        value=""
                                        onValueChange={(v) => setCcUsers([...ccUsers, Number(v)])}
                                        placeholder="Add CC User..."
                                    />
                                )}
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {ccUsers.map((uid) => {
                                        const u = (options?.employees ?? []).find((e) => e.id === uid) || ccUsersList.find((e) => e.id === uid);
                                        return (
                                            <div key={uid} className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
                                                <UserAvatar user={u} size="sm" />
                                                <span>{u?.name || `User #${uid}`}</span>
                                                {can.edit && <button type="button" onClick={() => setCcUsers(ccUsers.filter((x) => x !== uid))}>×</button>}
                                            </div>
                                        );
                                    })}
                                    {ccUsers.length === 0 && <span className="text-xs text-muted-foreground">No CC users</span>}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground">Group</label>
                                <Select value={groupId} onValueChange={setGroupId} disabled={!can.edit}>
                                    <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                                    <SelectContent>
                                        {(options?.groups ?? []).map((g) => <SelectItem key={g.id} value={String(g.id)}>{g.group_name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground">Type</label>
                                <Select value={typeId} onValueChange={setTypeId} disabled={!can.edit}>
                                    <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                                    <SelectContent>
                                        {(options?.types ?? []).map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.type}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground">Channel</label>
                                <Select value={channelId} onValueChange={setChannelId} disabled={!can.edit}>
                                    <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                                    <SelectContent>
                                        {(options?.channels ?? []).map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.channel_name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            {can.edit && (
                                <Button className="w-full" size="sm" onClick={handleUpdateMeta}>Update Ticket</Button>
                            )}
                            <div className="pt-2 border-t space-y-2">
                                <label className="text-xs text-muted-foreground">Tags</label>
                                <div className="flex flex-wrap gap-1">
                                    {((ticket as unknown as { tags?: { tag_id: number; tag?: { tag_name: string } }[] }).tags ?? []).map((tg) => (
                                        <Badge key={tg.tag_id} variant="secondary" className="text-xs gap-1">
                                            {tg.tag?.tag_name}
                                            {can.edit && <button type="button" onClick={() => router.delete(`/tickets/${ticket.id}/tags/${tg.tag_id}`, { preserveScroll: true })}>×</button>}
                                        </Badge>
                                    ))}
                                </div>
                                {can.edit && (
                                    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (!tagName) return; router.post(`/tickets/${ticket.id}/tags`, { tag_name: tagName }, { preserveScroll: true, onSuccess: () => setTagName('') }); }}>
                                        <input className="flex h-8 w-full rounded-md border px-2 text-xs" placeholder="Add tag..." value={tagName} onChange={(e) => setTagName(e.target.value)} />
                                        <Button type="submit" size="sm" variant="outline">Add</Button>
                                    </form>
                                )}
                            </div>
                                </TabsContent>
                                <TabsContent value="contact" className="pt-2 text-xs space-y-1">
                                    <div className="font-medium">{ticket.requester?.name || '-'}</div>
                                    <div className="text-muted-foreground">{ticket.requester?.email || '-'}</div>
                                </TabsContent>
                                <TabsContent value="other" className="pt-2 text-xs space-y-2">
                                    <div className="font-medium flex items-center gap-1"><Bell className="h-3.5 w-3.5" /> Reminder Timeline</div>
                                    <div className="text-muted-foreground">
                                        {(ticket as unknown as { last_reminded_at?: string | null }).last_reminded_at
                                            ? `Last Sent: ${(ticket as unknown as { last_reminded_at?: string }).last_reminded_at}`
                                            : 'No reminders sent yet.'}
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
