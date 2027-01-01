import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Trash2, UserPlus } from 'lucide-react';
import { BiometricDevice, BiometricMapping, MachineUser } from '../types';

interface Props {
    mode: 'mappings' | 'machine-users';
    mappings: BiometricMapping[];
    machineUsers: MachineUser[];
    devices: BiometricDevice[];
    employees: { id: number; name: string; email: string }[];
    canManage: boolean;
}

export const BiometricMappingsTab: React.FC<Props> = React.memo(({ mode, mappings, machineUsers, devices, employees, canManage }) => {
    const [userId, setUserId] = useState('');
    const [bioId, setBioId] = useState('');
    const [deviceId, setDeviceId] = useState('');

    const handleMap = (e: React.FormEvent) => {
        e.preventDefault();
        if (!userId || !bioId) return;
        router.post('/biometric/mappings', {
            user_id: Number(userId),
            biometric_user_id: bioId,
            biometric_device_id: deviceId ? Number(deviceId) : null,
        }, {
            preserveScroll: true,
            only: ['mappings', 'stats'],
            onSuccess: () => { setUserId(''); setBioId(''); },
        });
    };

    if (mode === 'machine-users') {
        return (
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Machine Users ({machineUsers.length})</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="py-2 pr-3">Biometric User ID</th>
                                <th className="py-2 pr-3">Device SN</th>
                                <th className="py-2 pr-3">Punch Count</th>
                                <th className="py-2">Last Punch</th>
                            </tr>
                        </thead>
                        <tbody>
                            {machineUsers.map((mu, idx) => (
                                <tr key={`${mu.biometric_user_id}-${idx}`} className="border-b last:border-0">
                                    <td className="py-2 pr-3 font-medium">{mu.biometric_user_id}</td>
                                    <td className="py-2 pr-3 text-muted-foreground">{mu.device_sn}</td>
                                    <td className="py-2 pr-3">{mu.punch_count}</td>
                                    <td className="py-2 text-xs text-muted-foreground">{mu.last_punch}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            {canManage && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Assign Employee Biometric ID</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleMap} className="grid grid-cols-1 md:grid-cols-4 gap-2">
                            <Select value={userId} onValueChange={setUserId}>
                                <SelectTrigger><SelectValue placeholder="Select Employee *" /></SelectTrigger>
                                <SelectContent>
                                    {employees.map((emp) => (
                                        <SelectItem key={emp.id} value={String(emp.id)}>{emp.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Input placeholder="Biometric User ID *" value={bioId} onChange={(e) => setBioId(e.target.value)} required />
                            <Select value={deviceId} onValueChange={setDeviceId}>
                                <SelectTrigger><SelectValue placeholder="Any Device" /></SelectTrigger>
                                <SelectContent>
                                    {devices.map((d) => (
                                        <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button type="submit">
                                <UserPlus className="h-4 w-4 mr-1" /> Save Mapping
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="p-3">Employee</th>
                                <th className="p-3">Biometric ID</th>
                                <th className="p-3">Device</th>
                                <th className="p-3">Status</th>
                                {canManage && <th className="p-3 text-right">Action</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {mappings.map((m) => (
                                <tr key={m.id} className="border-b last:border-0">
                                    <td className="p-3 font-medium">{m.user?.name || `User #${m.user_id}`}</td>
                                    <td className="p-3">{m.biometric_user_id}</td>
                                    <td className="p-3 text-muted-foreground">{m.device?.name || 'All Devices'}</td>
                                    <td className="p-3"><Badge variant={m.is_active ? 'default' : 'secondary'}>{m.is_active ? 'Active' : 'Inactive'}</Badge></td>
                                    {canManage && (
                                        <td className="p-3 text-right">
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/biometric/mappings/${m.id}`, { preserveScroll: true, only: ['mappings', 'stats'] })}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        </div>
    );
});
