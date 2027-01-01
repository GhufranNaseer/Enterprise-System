import { Head, router, useForm } from '@inertiajs/react';
import { Activity, Cpu, Fingerprint, Link2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { PageHeader } from '@/components/erp/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import type { BiometricPageProps } from './types';

export default function BiometricIndex({
    tab,
    devices,
    mappings,
    rawLogs,
    syncHistories,
    employees,
    filters,
    can,
}: BiometricPageProps) {
    const [activeTab, setActiveTab] = useState<'devices' | 'mappings' | 'raw_logs' | 'sync_history'>(tab);
    const [search, setSearch] = useState(filters.search);
    const [deviceDrawerOpen, setDeviceDrawerOpen] = useState(false);
    const [mappingDrawerOpen, setMappingDrawerOpen] = useState(false);

    const deviceForm = useForm({
        name: '',
        serial_number: '',
        ip_address: '',
        location: '',
        purpose: 'attendance',
    });

    const mappingForm = useForm({
        user_id: '',
        biometric_user_id: '',
        biometric_device_id: 'all',
    });

    const switchTab = (next: string) => {
        const valid = next as 'devices' | 'mappings' | 'raw_logs' | 'sync_history';
        setActiveTab(valid);
        window.history.replaceState({}, '', `/biometric?tab=${valid}`);
    };

    const applyLogFilters = (overrides: Record<string, string>) => {
        router.get(
            '/biometric',
            { tab: 'raw_logs', search, status: filters.status, ...overrides },
            { preserveState: true, replace: true, only: ['rawLogs', 'filters'] },
        );
    };

    const submitDevice = (e: React.FormEvent) => {
        e.preventDefault();
        deviceForm.post('/biometric/devices', {
            preserveScroll: true,
            onSuccess: () => {
                setDeviceDrawerOpen(false);
                deviceForm.reset();
                toast.success('Biometric device registered.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to register device.'),
        });
    };

    const submitMapping = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/biometric/mappings',
            {
                user_id: Number(mappingForm.data.user_id),
                biometric_user_id: mappingForm.data.biometric_user_id,
                biometric_device_id: mappingForm.data.biometric_device_id === 'all' ? null : Number(mappingForm.data.biometric_device_id),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMappingDrawerOpen(false);
                    mappingForm.reset();
                    toast.success('Employee biometric mapping saved.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to save mapping.'),
            },
        );
    };

    return (
        <AppLayout>
            <Head title="Biometric Devices & Logs" />

            <PageHeader
                title="Biometric Attendance"
                description="Manage ZKTeco/biometric devices, employee machine ID mappings, raw punch logs, and sync history."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Biometric' },
                ]}
                actions={
                    can.manage && (
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" onClick={() => setMappingDrawerOpen(true)}>
                                <Link2 className="mr-1.5 h-3.5 w-3.5" />
                                Map Employee
                            </Button>
                            <Button size="sm" onClick={() => setDeviceDrawerOpen(true)}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Device
                            </Button>
                        </div>
                    )
                }
            />

            <Tabs value={activeTab} onValueChange={switchTab} className="space-y-4">
                <TabsList className="w-fit max-w-full">
                    <TabsTrigger value="devices">
                        <Cpu className="h-3.5 w-3.5" />
                        Devices ({devices.length})
                    </TabsTrigger>
                    <TabsTrigger value="mappings">
                        <Fingerprint className="h-3.5 w-3.5" />
                        Employee Mappings ({mappings.length})
                    </TabsTrigger>
                    <TabsTrigger value="raw_logs">
                        <Activity className="h-3.5 w-3.5" />
                        Raw Logs ({rawLogs.length})
                    </TabsTrigger>
                    <TabsTrigger value="sync_history">
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync History ({syncHistories.length})
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="devices">
                    <Card className="overflow-hidden">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5">Device Name</th>
                                    <th className="px-4 py-2.5">Serial Number</th>
                                    <th className="px-4 py-2.5">IP / Location</th>
                                    <th className="px-4 py-2.5">Mapped Users</th>
                                    <th className="px-4 py-2.5">Last Heartbeat</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {devices.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                                            No biometric devices registered yet.
                                        </td>
                                    </tr>
                                ) : (
                                    devices.map((d) => (
                                        <tr key={d.id} className="hover:bg-muted/20">
                                            <td className="px-4 py-2.5 font-medium">{d.name}</td>
                                            <td className="px-4 py-2.5 font-mono">{d.serial_number}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">
                                                {[d.ip_address, d.location].filter(Boolean).join(' · ') || '—'}
                                            </td>
                                            <td className="px-4 py-2.5 tabular-nums">{d.mappings_count}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{d.last_heartbeat_label}</td>
                                            <td className="px-4 py-2.5 text-right">
                                                {can.manage && (
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-7 px-2 text-[11px]"
                                                            onClick={() =>
                                                                router.post(`/biometric/devices/${d.id}/sync`, {}, {
                                                                    preserveScroll: true,
                                                                    onSuccess: () => toast.success('Device synced.'),
                                                                })
                                                            }
                                                        >
                                                            <RefreshCw className="mr-1 h-3 w-3" /> Sync
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-7 w-7 text-destructive"
                                                            onClick={() =>
                                                                router.delete(`/biometric/devices/${d.id}`, {
                                                                    preserveScroll: true,
                                                                    onSuccess: () => toast.info('Device removed.'),
                                                                })
                                                            }
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </Card>
                </TabsContent>

                <TabsContent value="mappings">
                    <Card className="overflow-hidden">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5">Employee</th>
                                    <th className="px-4 py-2.5">Biometric User ID</th>
                                    <th className="px-4 py-2.5">Device</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {mappings.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                                            No employee biometric mappings configured yet.
                                        </td>
                                    </tr>
                                ) : (
                                    mappings.map((m) => (
                                        <tr key={m.id} className="hover:bg-muted/20">
                                            <td className="px-4 py-2.5 font-medium">{m.employee_name}</td>
                                            <td className="px-4 py-2.5 font-mono">{m.biometric_user_id}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{m.device_name}</td>
                                            <td className="px-4 py-2.5 text-right">
                                                {can.manage && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7 text-destructive"
                                                        onClick={() =>
                                                            router.delete(`/biometric/mappings/${m.id}`, {
                                                                preserveScroll: true,
                                                                onSuccess: () => toast.info('Mapping removed.'),
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </Card>
                </TabsContent>

                <TabsContent value="raw_logs" className="space-y-3">
                    <Card className="p-3">
                        <form
                            className="flex flex-wrap items-center gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyLogFilters({ search });
                            }}
                        >
                            <div className="relative w-60">
                                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search device SN or user ID..."
                                    className="h-8 pl-8 text-xs"
                                />
                            </div>
                            <Select value={filters.status} onValueChange={(v) => applyLogFilters({ status: v })}>
                                <SelectTrigger className="h-8 w-36 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="processed">Processed</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="failed">Failed</SelectItem>
                                </SelectContent>
                            </Select>
                        </form>
                    </Card>

                    <Card className="overflow-hidden">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5">Device SN</th>
                                    <th className="px-4 py-2.5">Machine User ID</th>
                                    <th className="px-4 py-2.5">Employee</th>
                                    <th className="px-4 py-2.5">Punch Time</th>
                                    <th className="px-4 py-2.5">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {rawLogs.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                            No raw biometric logs recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    rawLogs.map((l) => (
                                        <tr key={l.id} className="hover:bg-muted/20">
                                            <td className="px-4 py-2.5 font-mono">{l.device_sn}</td>
                                            <td className="px-4 py-2.5 font-mono">{l.biometric_user_id}</td>
                                            <td className="px-4 py-2.5 font-medium">{l.employee_name}</td>
                                            <td className="px-4 py-2.5 tabular-nums">{l.punch_time_label}</td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant={l.status === 'processed' ? 'default' : l.status === 'failed' ? 'destructive' : 'secondary'} className="text-[10px]">
                                                    {l.status}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </Card>
                </TabsContent>

                <TabsContent value="sync_history">
                    <Card className="overflow-hidden">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5">Device</th>
                                    <th className="px-4 py-2.5">Fetched / Processed</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5">Notes</th>
                                    <th className="px-4 py-2.5">Time</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {syncHistories.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                            No sync history recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    syncHistories.map((h) => (
                                        <tr key={h.id} className="hover:bg-muted/20">
                                            <td className="px-4 py-2.5 font-medium">{h.device_name}</td>
                                            <td className="px-4 py-2.5 tabular-nums">{h.records_fetched} / {h.records_processed}</td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant="outline" className="text-[10px]">{h.status}</Badge>
                                            </td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{h.notes || '—'}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{h.created_at_label}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </Card>
                </TabsContent>
            </Tabs>

            <ActionDrawer open={deviceDrawerOpen} onOpenChange={setDeviceDrawerOpen} title="Register Biometric Device" description="Add a ZKTeco or biometric attendance terminal.">
                <form onSubmit={submitDevice} className="space-y-4">
                    <div>
                        <Label className="text-xs">Device Name *</Label>
                        <Input value={deviceForm.data.name} onChange={(e) => deviceForm.setData('name', e.target.value)} placeholder="Main Entrance ZKTeco" className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Serial Number *</Label>
                        <Input value={deviceForm.data.serial_number} onChange={(e) => deviceForm.setData('serial_number', e.target.value)} placeholder="SYZ8241200977" className="mt-1 h-9 text-xs" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label className="text-xs">IP Address</Label>
                            <Input value={deviceForm.data.ip_address} onChange={(e) => deviceForm.setData('ip_address', e.target.value)} placeholder="192.168.1.201" className="mt-1 h-9 text-xs" />
                        </div>
                        <div>
                            <Label className="text-xs">Location</Label>
                            <Input value={deviceForm.data.location} onChange={(e) => deviceForm.setData('location', e.target.value)} placeholder="Karachi HQ" className="mt-1 h-9 text-xs" />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => setDeviceDrawerOpen(false)}>Cancel</Button>
                        <Button type="submit" size="sm" disabled={deviceForm.processing}>Save Device</Button>
                    </div>
                </form>
            </ActionDrawer>

            <ActionDrawer open={mappingDrawerOpen} onOpenChange={setMappingDrawerOpen} title="Map Employee to Biometric ID" description="Link an employee to their biometric terminal user ID.">
                <form onSubmit={submitMapping} className="space-y-4">
                    <div>
                        <Label className="text-xs">Employee *</Label>
                        <Select value={mappingForm.data.user_id} onValueChange={(v) => mappingForm.setData('user_id', v)}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue placeholder="Select employee" />
                            </SelectTrigger>
                            <SelectContent>
                                {employees.map((e) => (
                                    <SelectItem key={e.id} value={String(e.id)}>
                                        {e.name} ({e.code})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Biometric Machine User ID *</Label>
                        <Input value={mappingForm.data.biometric_user_id} onChange={(e) => mappingForm.setData('biometric_user_id', e.target.value)} placeholder="e.g. 104" className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Device</Label>
                        <Select value={mappingForm.data.biometric_device_id} onValueChange={(v) => mappingForm.setData('biometric_device_id', v)}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Devices</SelectItem>
                                {devices.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name} ({d.serial_number})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => setMappingDrawerOpen(false)}>Cancel</Button>
                        <Button type="submit" size="sm">Save Mapping</Button>
                    </div>
                </form>
            </ActionDrawer>
        </AppLayout>
    );
}
