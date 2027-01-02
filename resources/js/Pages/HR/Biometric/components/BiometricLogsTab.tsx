import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Eye, RefreshCw, Search } from 'lucide-react';
import { BiometricDevice, BiometricRawLog } from '../types';
import { PaginationBar } from './PaginationBar';

interface Props {
    rawLogs: {
        data: BiometricRawLog[];
        current_page: number;
        last_page: number;
        total: number;
    };
    devices: BiometricDevice[];
    filters: { search: string; status: string; device_sn?: string; date?: string };
    canReprocess: boolean;
}

export const BiometricLogsTab: React.FC<Props> = React.memo(({ rawLogs, devices, filters, canReprocess }) => {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status || 'all');
    const [deviceSn, setDeviceSn] = useState(filters.device_sn || 'all');
    const [date, setDate] = useState(filters.date || '');
    const [payloadLog, setPayloadLog] = useState<BiometricRawLog | null>(null);

    const applyFilter = (next: Partial<{ search: string; status: string; device_sn: string; date: string }> = {}) => {
        router.get('/biometric', {
            tab: 'logs',
            search: next.search ?? search,
            status: next.status ?? status,
            device_sn: next.device_sn ?? deviceSn,
            date: next.date ?? date,
        }, {
            preserveState: true,
            preserveScroll: true,
            only: ['rawLogs', 'filters'],
        });
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                        <Input className="pl-8 w-48" placeholder="Search ID, SN, Employee..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyFilter()} />
                    </div>
                    <div className="w-44">
                        <Combobox
                            value={deviceSn}
                            onValueChange={(v) => {
                                const next = v || 'all';
                                setDeviceSn(next);
                                applyFilter({ device_sn: next });
                            }}
                            options={[
                                { value: 'all', label: 'All Devices' },
                                ...devices.map((d) => ({ value: d.serial_number, label: d.name })),
                            ]}
                            placeholder="All Devices"
                            searchPlaceholder="Search device..."
                        />
                    </div>
                    <Input type="date" className="w-36" value={date} onChange={(e) => { setDate(e.target.value); applyFilter({ date: e.target.value }); }} />
                    <Select value={status} onValueChange={(v) => { setStatus(v); applyFilter({ status: v }); }}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="processed">Processed</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="failed">Failed</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => applyFilter()}>Filter</Button>
                </div>
                {canReprocess && (
                    <Button size="sm" onClick={() => router.post('/biometric/logs/reprocess-all', {}, { preserveScroll: true, only: ['rawLogs', 'stats'] })}>
                        <RefreshCw className="h-3.5 w-3.5 mr-1" /> Reprocess All
                    </Button>
                )}
            </div>

            <Card>
                <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="p-3">Employee</th>
                                <th className="p-3">Bio ID</th>
                                <th className="p-3">Device SN</th>
                                <th className="p-3">Device Clock</th>
                                <th className="p-3">Punch UTC</th>
                                <th className="p-3">Status</th>
                                <th className="p-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rawLogs.data.map((log) => (
                                <tr key={log.id} className="border-b last:border-0">
                                    <td className="p-3 font-medium">{log.user?.name || 'Unmapped'}</td>
                                    <td className="p-3">{log.biometric_user_id}</td>
                                    <td className="p-3 text-muted-foreground">{log.device_sn}</td>
                                    <td className="p-3 text-xs">{log.device_time || '-'}</td>
                                    <td className="p-3 text-xs">{log.punch_time}</td>
                                    <td className="p-3">
                                        <Badge variant={log.status === 'processed' ? 'default' : log.status === 'failed' ? 'destructive' : 'secondary'}>
                                            {log.status}
                                        </Badge>
                                    </td>
                                    <td className="p-3 text-right space-x-1">
                                        <Button size="sm" variant="ghost" onClick={() => setPayloadLog(log)}>
                                            <Eye className="h-3.5 w-3.5" />
                                        </Button>
                                        {canReprocess && log.status !== 'processed' && (
                                            <Button size="sm" variant="outline" onClick={() => router.post(`/biometric/logs/${log.id}/reprocess`, {}, { preserveScroll: true, only: ['rawLogs', 'stats'] })}>
                                                Reprocess
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <PaginationBar currentPage={rawLogs.current_page} lastPage={rawLogs.last_page} total={rawLogs.total} pageParam="logs_page" tab="logs" onlyProp="rawLogs" />
                </CardContent>
            </Card>

            <Dialog open={!!payloadLog} onOpenChange={(o) => !o && setPayloadLog(null)}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Raw Log Payload #{payloadLog?.id}</DialogTitle></DialogHeader>
                    <pre className="text-xs bg-muted p-3 rounded-md overflow-auto max-h-80">
                        {JSON.stringify(payloadLog?.raw_payload ?? payloadLog, null, 2)}
                    </pre>
                </DialogContent>
            </Dialog>
        </div>
    );
});
