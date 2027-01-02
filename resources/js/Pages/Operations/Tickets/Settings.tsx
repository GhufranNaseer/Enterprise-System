import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface Props {
    types: { id: number; type: string }[];
    channels: { id: number; channel_name: string }[];
    groups: { id: number; group_name: string }[];
    agents: { id: number; status: 'enabled' | 'disabled'; agent?: { name: string }; group?: { group_name: string } }[];
    templates: { id: number; reply_heading: string; reply_text: string }[];
    customForms: { id: number; field_display_name: string; field_type: string; status: string }[];
    ticketClosingRestriction?: boolean;
}

export default function TicketSettings({ types, channels, groups, agents, templates, customForms, ticketClosingRestriction = false }: Props) {
    const [typeName, setTypeName] = useState('');
    const [channelName, setChannelName] = useState('');
    const [groupName, setGroupName] = useState('');
    const [editItem, setEditItem] = useState<{ kind: 'type' | 'channel' | 'group' | 'template'; id: number; name: string; extra?: string } | null>(null);

    return (
        <AppLayout title="Ticket Settings">
            <Head title="Ticket Settings" />
            <div className="p-4 md:p-6 space-y-4">
                <div className="flex items-center gap-2">
                    <Link href="/tickets"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back to Tickets</Button></Link>
                    <h1 className="text-xl font-semibold">Ticket Settings</h1>
                </div>

                <Tabs defaultValue="types">
                    <TabsList className="flex flex-wrap h-auto gap-1">
                        <TabsTrigger value="general">General</TabsTrigger>
                        <TabsTrigger value="types">Types ({types.length})</TabsTrigger>
                        <TabsTrigger value="channels">Channels ({channels.length})</TabsTrigger>
                        <TabsTrigger value="groups">Groups ({groups.length})</TabsTrigger>
                        <TabsTrigger value="agents">Agents ({agents.length})</TabsTrigger>
                        <TabsTrigger value="templates">Reply Templates ({templates.length})</TabsTrigger>
                        <TabsTrigger value="email">Email / IMAP</TabsTrigger>
                        <TabsTrigger value="forms">Custom Form ({customForms.length})</TabsTrigger>
                    </TabsList>

                    <TabsContent value="general">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">General Ticket Settings</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                <div>
                                    <label className="text-muted-foreground block mb-1">Ticket Number Prefix</label>
                                    <Input defaultValue="TKT-" readOnly />
                                </div>
                                <div>
                                    <label className="text-muted-foreground block mb-1">Default Priority</label>
                                    <Input defaultValue="medium" readOnly />
                                </div>
                                <div className="md:col-span-2 flex items-center justify-between border-t pt-3">
                                    <div>
                                        <div className="font-medium text-sm">Ticket Closing Restriction</div>
                                        <div className="text-muted-foreground">Only allow ticket creator, assigner, or Admin to close tickets.</div>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={ticketClosingRestriction ? 'default' : 'outline'}
                                        onClick={() => router.post('/tickets/settings/general', { ticket_closing_restriction: !ticketClosingRestriction }, { preserveScroll: true })}
                                    >
                                        {ticketClosingRestriction ? 'Enabled' : 'Disabled'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="types">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Types</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); router.post('/tickets/settings/types', { type: typeName }, { onSuccess: () => setTypeName('') }); }}>
                                    <Input placeholder="New Ticket Type" value={typeName} onChange={(e) => setTypeName(e.target.value)} required />
                                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add</Button>
                                </form>
                                {types.map((t) => (
                                    <div key={t.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <span>{t.type}</span>
                                        <div className="flex items-center gap-1">
                                            <Button size="sm" variant="ghost" onClick={() => setEditItem({ kind: 'type', id: t.id, name: t.type })}><Pencil className="h-3.5 w-3.5" /></Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/tickets/settings/types/${t.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="channels">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Channels</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); router.post('/tickets/settings/channels', { channel_name: channelName }, { onSuccess: () => setChannelName('') }); }}>
                                    <Input placeholder="New Channel" value={channelName} onChange={(e) => setChannelName(e.target.value)} required />
                                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add</Button>
                                </form>
                                {channels.map((c) => (
                                    <div key={c.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <span>{c.channel_name}</span>
                                        <div className="flex items-center gap-1">
                                            <Button size="sm" variant="ghost" onClick={() => setEditItem({ kind: 'channel', id: c.id, name: c.channel_name })}><Pencil className="h-3.5 w-3.5" /></Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/tickets/settings/channels/${c.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="groups">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Groups</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); router.post('/tickets/settings/groups', { group_name: groupName }, { onSuccess: () => setGroupName('') }); }}>
                                    <Input placeholder="New Group" value={groupName} onChange={(e) => setGroupName(e.target.value)} required />
                                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add</Button>
                                </form>
                                {groups.map((g) => (
                                    <div key={g.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <span>{g.group_name}</span>
                                        <div className="flex items-center gap-1">
                                            <Button size="sm" variant="ghost" onClick={() => setEditItem({ kind: 'group', id: g.id, name: g.group_name })}><Pencil className="h-3.5 w-3.5" /></Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/tickets/settings/groups/${g.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="agents">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Agents</CardTitle></CardHeader>
                            <CardContent className="p-4 space-y-3">
                                <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); router.post('/tickets/settings/agents', Object.fromEntries(fd.entries()), { preserveScroll: true }); }}>
                                    <Input name="agent_id" type="number" placeholder="Agent User ID *" className="w-40" required />
                                    <Input name="group_id" type="number" placeholder="Group ID (optional)" className="w-40" />
                                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add Agent</Button>
                                </form>
                                {agents.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <span>{a.agent?.name || 'Agent'} <span className="text-xs text-muted-foreground">({a.group?.group_name || 'All'})</span></span>
                                        <div className="flex items-center gap-2">
                                            <Button size="sm" variant="outline" onClick={() => router.post(`/tickets/settings/agents/${a.id}/toggle`, {}, { preserveScroll: true })}>
                                                <Badge variant={a.status === 'enabled' ? 'default' : 'secondary'}>{a.status}</Badge>
                                            </Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/tickets/settings/agents/${a.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="templates">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Reply Templates</CardTitle></CardHeader>
                            <CardContent className="p-4 space-y-3">
                                <form className="grid grid-cols-1 md:grid-cols-3 gap-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); router.post('/tickets/settings/templates', Object.fromEntries(fd.entries()), { preserveScroll: true }); e.currentTarget.reset(); }}>
                                    <Input name="reply_heading" placeholder="Template Heading *" required />
                                    <Input name="reply_text" placeholder="Template Text *" required />
                                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add Template</Button>
                                </form>
                                {templates.map((tpl) => (
                                    <div key={tpl.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <div><div className="font-medium">{tpl.reply_heading}</div><div className="text-xs text-muted-foreground">{tpl.reply_text}</div></div>
                                        <div className="flex items-center gap-1">
                                            <Button size="sm" variant="ghost" onClick={() => setEditItem({ kind: 'template', id: tpl.id, name: tpl.reply_heading, extra: tpl.reply_text })}><Pencil className="h-3.5 w-3.5" /></Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/tickets/settings/templates/${tpl.id}`)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="email">
                        <Card>
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Ticket Email / IMAP Settings</CardTitle></CardHeader>
                            <CardContent>
                                <form className="grid grid-cols-1 md:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); router.post('/tickets/settings/email', Object.fromEntries(fd.entries())); }}>
                                    <Input name="mail_from_name" placeholder="Mail From Name" />
                                    <Input name="mail_from_email" placeholder="Mail From Email" />
                                    <Input name="imap_host" placeholder="IMAP Host" />
                                    <Input name="imap_port" placeholder="IMAP Port (993)" />
                                    <Input name="mail_username" placeholder="IMAP Username" />
                                    <Input name="imap_encryption" placeholder="Encryption (ssl)" />
                                    <div className="md:col-span-2 flex justify-end">
                                        <Button type="submit" size="sm">Save Email Settings</Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="forms">
                        <Card>
                            <CardContent className="p-4 space-y-2">
                                {customForms.map((f, idx) => (
                                    <div key={f.id} className="flex items-center justify-between border-b pb-2 text-sm">
                                        <span>{f.field_display_name} <span className="text-xs text-muted-foreground">({f.field_type})</span></span>
                                        <div className="flex items-center gap-1.5">
                                            {idx > 0 && (
                                                <Button size="sm" variant="ghost" onClick={() => {
                                                    const ids = customForms.map((x) => x.id);
                                                    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
                                                    router.post('/tickets/settings/custom-forms/sort', { ids }, { preserveScroll: true });
                                                }}>↑</Button>
                                            )}
                                            <Button size="sm" variant="outline" onClick={() => router.post(`/tickets/settings/custom-forms/${f.id}/toggle`)}>
                                                <Badge variant={f.status === 'active' ? 'default' : 'secondary'}>{f.status}</Badge>
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>

                <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Edit {editItem?.kind}</DialogTitle></DialogHeader>
                        {editItem && (
                            <form className="space-y-3" onSubmit={(e) => {
                                e.preventDefault();
                                const urlMap = {
                                    type: `/tickets/settings/types/${editItem.id}`,
                                    channel: `/tickets/settings/channels/${editItem.id}`,
                                    group: `/tickets/settings/groups/${editItem.id}`,
                                    template: `/tickets/settings/templates/${editItem.id}`,
                                };
                                const payload = editItem.kind === 'type' ? { type: editItem.name }
                                    : editItem.kind === 'channel' ? { channel_name: editItem.name }
                                    : editItem.kind === 'group' ? { group_name: editItem.name }
                                    : { reply_heading: editItem.name, reply_text: editItem.extra || '' };
                                router.put(urlMap[editItem.kind], payload, { preserveScroll: true, onSuccess: () => setEditItem(null) });
                            }}>
                                <Input value={editItem.name} onChange={(e) => setEditItem({ ...editItem, name: e.target.value })} required />
                                {editItem.kind === 'template' && (
                                    <Input value={editItem.extra || ''} onChange={(e) => setEditItem({ ...editItem, extra: e.target.value })} required />
                                )}
                                <div className="flex justify-end gap-2">
                                    <Button type="button" variant="outline" onClick={() => setEditItem(null)}>Cancel</Button>
                                    <Button type="submit">Save</Button>
                                </div>
                            </form>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
