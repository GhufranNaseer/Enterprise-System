import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { BiometricDevice } from '../types';

interface Props {
    devices: BiometricDevice[];
    canManage: boolean;
}

export const BiometricDevicesTab: React.FC<Props> = React.memo(({ devices, canManage }) => {
    const [form, setForm] = useState({ name: '', serial_number: '', ip_address: '', location: '' });
    const [submitting, setSubmitting] = useState(false);

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        router.post('/biometric/devices', { ...form, is_active: true }, {
            preserveScroll: true,
            only: ['devices', 'stats'],
            onSuccess: () => setForm({ name: '', serial_number: '', ip_address: '', location: '' }),
            onFinish: () => setSubmitting(false),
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
                        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-5 gap-2">
                            <Input placeholder="Device Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                            <Input placeholder="Serial Number *" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} required />
                            <Input placeholder="IP Address" value={form.ip_address} onChange={(e) => setForm({ ...form, ip_address: e.target.value })} />
                            <Input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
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
                                <p className="text-xs text-muted-foreground">SN: {d.serial_number} {d.ip_address ? `• IP: ${d.ip_address}` : ''}</p>
                                <p className="text-xs text-muted-foreground">Mappings: {d.mappings_count ?? 0} • Last Sync: {d.last_sync_at || 'Never'}</p>
                            </div>
                            {canManage && (
                                <div className="flex items-center gap-1.5">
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
        </div>
    );
});
