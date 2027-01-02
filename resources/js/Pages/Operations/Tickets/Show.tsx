import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Bell, Download, Send, Trash2 } from 'lucide-react';
import { TicketItem, TicketOptions } from './types';

interface Props {
    ticket: TicketItem;
    can: { edit: boolean; delete: boolean; reminder: boolean };
    options?: TicketOptions;
}

export default function TicketShow({ ticket, can, options }: Props) {
    const [message, setMessage] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<string>(ticket.status);
    const [priority, setPriority] = useState<string>(ticket.priority);
    const [agentId, setAgentId] = useState<string>(ticket.agent_id ? String(ticket.agent_id) : '');

    const handleReply = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(`/tickets/${ticket.id}/replies`, { message, file }, {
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
                                        <span>{r.created_at}</span>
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
                                <CardTitle className="text-sm">Post Reply</CardTitle>
                                {(options?.templates ?? []).length > 0 && (
                                    <Select onValueChange={(v) => setMessage((prev) => prev ? `${prev}\n${v}` : v)}>
                                        <SelectTrigger className="w-48 h-8 text-xs"><SelectValue placeholder="Insert Template..." /></SelectTrigger>
                                        <SelectContent>
                                            {options!.templates!.map((tpl) => <SelectItem key={tpl.id} value={tpl.reply_text}>{tpl.reply_heading}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleReply} className="space-y-3">
                                    <Textarea rows={4} placeholder="Write your reply..." value={message} onChange={(e) => setMessage(e.target.value)} required />
                                    <div className="flex items-center justify-between gap-2">
                                        <input type="file" className="text-xs" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                                        <Button type="submit" size="sm"><Send className="h-3.5 w-3.5 mr-1" /> Send Reply</Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="h-fit">
                        <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Details</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            <div>
                                <label className="text-xs text-muted-foreground">Status</label>
                                <Select value={status} onValueChange={setStatus} disabled={!can.edit}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="open">Open</SelectItem>
                                        <SelectItem value="pending">Pending</SelectItem>
                                        <SelectItem value="resolved">Resolved</SelectItem>
                                        <SelectItem value="closed">Closed</SelectItem>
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
                                <Select value={agentId} onValueChange={setAgentId} disabled={!can.edit}>
                                    <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                                    <SelectContent>
                                        {(options?.employees ?? []).map((e) => <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center justify-between text-xs pt-2 border-t">
                                <span className="text-muted-foreground">Type</span>
                                <Badge variant="outline">{ticket.type?.type || '-'}</Badge>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Channel</span>
                                <Badge variant="outline">{ticket.channel?.channel_name || '-'}</Badge>
                            </div>
                            {can.edit && (
                                <Button className="w-full" size="sm" onClick={handleUpdateMeta}>Update Ticket</Button>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
