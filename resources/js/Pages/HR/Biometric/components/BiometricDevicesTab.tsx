import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pencil, Plus, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { BiometricDevice } from '../types';

interface Props {
    devices: BiometricDevice[];
    totalMappings: number;
    canManage: boolean;
}

export const BiometricDevicesTab: React.FC<Props> = React.memo(({ devices, totalMappings, canManage }) => {
    const [form, setForm] = useState({ name: '', serial_number: '', ip_address: '', port: '4370', timezone: 'Asia/Karachi', location: '' });
    const [editing, setEditing] = useState<BiometricDevice | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        router.post('/biometric/devices', { ...form, port: Number(form.port) || 4370, is_active: true }, {
            preserveScroll: true,
            only: ['devices', 'stats'],
            onSuccess: () => setForm({ name: '', serial_number: '', ip_address: '', port: '4370', timezone: 'Asia/Karachi', location: '' }),
            onFinish: () => setSubmitting(false),
        });
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing) return;
        router.put(`/biometric/devices/${editing.id}`, {
            name: editing.name,
            serial_number: editing.serial_number,
            ip_address: editing.ip_address || '',
            port: editing.port || 4370,
            timezone: editing.timezone || 'Asia/Karachi',
            location: editing.location || '',
            is_active: editing.is_active,
        }, {
            preserveScroll: true,
            only: ['devices', 'stats'],
            onSuccess: () => setEditing(null),
        });
    };

    return (
        <div className="space-y-4">
            {canManage && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Add Biometric Device</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-6 gap-2">
                            <Input placeholder="Device Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                            <Input placeholder="Serial Number *" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} required />
                            <Input placeholder="IP Address" value={form.ip_address} onChange={(e) => setForm({ ...form, ip_address: e.target.value })} />
                            <Input placeholder="Port (4370)" type="number" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} />
                            <Input placeholder="Timezone" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
                            <Button type="submit" disabled={submitting}>
                                <Plus className="h-4 w-4 mr-1" /> Add Device
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {devices.map((d) => (
                    <Card key={d.id}>
                        <CardContent className="p-4 flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm">{d.name}</span>
                                    <Badge variant={d.is_active ? 'default' : 'secondary'}>{d.is_active ? 'Active' : 'Inactive'}</Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    SN: {d.serial_number} {d.ip_address ? `• IP: ${d.ip_address}:${d.port ?? 4370}` : ''}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Timezone: {d.timezone || 'Asia/Karachi'} • Mappings: {d.mappings_count || totalMappings} • Last Seen: {d.last_sync_at || 'Never'}
                                </p>
                            </div>
                            {canManage && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <Button size="sm" variant="outline" onClick={() => setEditing(d)}>
                                        <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.post(`/biometric/devices/${d.id}/test-connection`, {}, { preserveScroll: true })}>
                                        <Wifi className="h-3.5 w-3.5 mr-1" /> Test
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.post(`/biometric/devices/${d.id}/sync`, {}, { preserveScroll: true, only: ['devices', 'rawLogs', 'syncHistories', 'stats'] })}>
                                        <RefreshCw className="h-3.5 w-3.5 mr-1" /> Sync
                                    </Button>
                                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/biometric/devices/${d.id}`, { preserveScroll: true, only: ['devices', 'stats'] })}>
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Edit Biometric Device</DialogTitle></DialogHeader>
                    {editing && (
                        <form onSubmit={handleUpdate} className="space-y-3">
                            <Input placeholder="Device Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
                            <Input placeholder="Serial Number" value={editing.serial_number} onChange={(e) => setEditing({ ...editing, serial_number: e.target.value })} required />
                            <div className="grid grid-cols-2 gap-2">
                                <Input placeholder="IP Address" value={editing.ip_address || ''} onChange={(e) => setEditing({ ...editing, ip_address: e.target.value })} />
                                <Input placeholder="Port" type="number" value={editing.port ?? 4370} onChange={(e) => setEditing({ ...editing, port: Number(e.target.value) })} />
                            </div>
                            <Input placeholder="Timezone" value={editing.timezone || 'Asia/Karachi'} onChange={(e) => setEditing({ ...editing, timezone: e.target.value })} />
                            <div className="flex justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                                <Button type="submit">Save Changes</Button>
                            </div>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
});
