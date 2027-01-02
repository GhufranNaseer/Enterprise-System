import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { BiometricDevice, BiometricMapping, MachineUser, MappingStats, Paginated } from '../types';
import { PaginationBar } from './PaginationBar';

interface Props {
    mode: 'mappings' | 'machine-users';
    mappings: BiometricMapping[];
    machineUsers: Paginated<MachineUser>;
    mappingStats: MappingStats;
    unmappedEmployees: { id: number; name: string; email: string }[];
    devices: BiometricDevice[];
    employees: { id: number; name: string; email: string }[];
    canManage: boolean;
}

export const BiometricMappingsTab: React.FC<Props> = React.memo(({
    mode,
    mappings,
    machineUsers,
    mappingStats,
    unmappedEmployees,
    devices,
    employees,
    canManage,
}) => {
    const [userId, setUserId] = useState('');
    const [bioId, setBioId] = useState('');
    const [deviceId, setDeviceId] = useState('');
    const [quickBioIds, setQuickBioIds] = useState<Record<number, string>>({});

    const handleMap = (e: React.FormEvent) => {
        e.preventDefault();
        if (!userId || !bioId) return;
        router.post('/biometric/mappings', {
            user_id: Number(userId),
            biometric_user_id: bioId,
            biometric_device_id: deviceId ? Number(deviceId) : null,
        }, {
            preserveScroll: true,
            only: ['mappings', 'machineUsers', 'mappingStats', 'unmappedEmployees', 'stats'],
            onSuccess: () => { setUserId(''); setBioId(''); },
        });
    };

    const kpis = (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{mappingStats.total}</p></CardContent></Card>
            <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Mapped</p><p className="text-xl font-bold text-emerald-600">{mappingStats.mapped}</p></CardContent></Card>
            <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Unmapped</p><p className="text-xl font-bold text-amber-600">{mappingStats.unmapped}</p></CardContent></Card>
            <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Mapping Rate</p><p className="text-xl font-bold">{mappingStats.rate}%</p></CardContent></Card>
        </div>
    );

    if (mode === 'machine-users') {
        return (
            <div className="space-y-4">
                {kpis}
                <Card>
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm font-medium">Machine Users ({machineUsers.total})</CardTitle>
                        {devices[0] && canManage && (
                            <Button size="sm" variant="outline" onClick={() => router.post(`/biometric/devices/${devices[0].id}/sync`, {}, { preserveScroll: true, only: ['machineUsers', 'mappingStats', 'rawLogs'] })}>
                                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Sync Now
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="py-2 pr-3">Biometric User ID</th>
                                    <th className="py-2 pr-3">Device SN</th>
                                    <th className="py-2 pr-3">Employee</th>
                                    <th className="py-2 pr-3">Punches</th>
                                    <th className="py-2 pr-3">Last Punch</th>
                                    {canManage && <th className="py-2 text-right">Action</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {machineUsers.data.map((mu, idx) => (
                                    <tr key={`${mu.biometric_user_id}-${idx}`} className="border-b last:border-0">
                                        <td className="py-2 pr-3 font-medium">{mu.biometric_user_id}</td>
                                        <td className="py-2 pr-3 text-muted-foreground">{mu.device_sn}</td>
                                        <td className="py-2 pr-3">
                                            {mu.is_mapped
                                                ? <Badge variant="default">{mu.mapped_user_name}</Badge>
                                                : <Badge variant="secondary">Unmapped</Badge>}
                                        </td>
                                        <td className="py-2 pr-3">{mu.punch_count}</td>
                                        <td className="py-2 pr-3 text-xs text-muted-foreground">{mu.last_punch}</td>
                                        {canManage && (
                                            <td className="py-2 text-right">
                                                {mu.is_mapped && mu.mapping_id ? (
                                                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/biometric/mappings/${mu.mapping_id}`, { preserveScroll: true, only: ['mappings', 'machineUsers', 'mappingStats'] })}>
                                                        Unmap
                                                    </Button>
                                                ) : (
                                                    <Button size="sm" variant="outline" onClick={() => setBioId(mu.biometric_user_id)}>
                                                        Map ID
                                                    </Button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <PaginationBar currentPage={machineUsers.current_page} lastPage={machineUsers.last_page} total={machineUsers.total} pageParam="mu_page" tab="machine-users" onlyProp="machineUsers" />
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {kpis}
            {canManage && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Assign Employee Biometric ID</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleMap} className="grid grid-cols-1 md:grid-cols-4 gap-2">
                            <Combobox
                                value={userId}
                                onValueChange={setUserId}
                                options={employees.map((emp) => ({
                                    value: String(emp.id),
                                    label: emp.name,
                                }))}
                                placeholder="Select Employee *"
                                searchPlaceholder="Search employee..."
                            />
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
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.delete(`/biometric/mappings/${m.id}`, { preserveScroll: true, only: ['mappings', 'machineUsers', 'mappingStats', 'unmappedEmployees', 'stats'] })}>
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

            {canManage && unmappedEmployees.length > 0 && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Unmapped Employees ({unmappedEmployees.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {unmappedEmployees.slice(0, 15).map((emp) => (
                            <div key={emp.id} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                                <span className="text-sm font-medium">{emp.name}</span>
                                <div className="flex items-center gap-2">
                                    <Input className="w-32 h-8" placeholder="Bio ID" value={quickBioIds[emp.id] || ''} onChange={(e) => setQuickBioIds({ ...quickBioIds, [emp.id]: e.target.value })} />
                                    <Button size="sm" onClick={() => {
                                        if (!quickBioIds[emp.id]) return;
                                        router.post('/biometric/mappings', { user_id: emp.id, biometric_user_id: quickBioIds[emp.id] }, {
                                            preserveScroll: true,
                                            only: ['mappings', 'machineUsers', 'mappingStats', 'unmappedEmployees', 'stats'],
                                        });
                                    }}>Assign</Button>
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
});
