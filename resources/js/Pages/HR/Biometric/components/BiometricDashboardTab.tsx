import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { HardDrive, Users, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { BiometricDevice, BiometricRawLog, BiometricStats } from '../types';

interface Props {
    stats: BiometricStats;
    devices: BiometricDevice[];
    recentLogs: BiometricRawLog[];
}

export const BiometricDashboardTab: React.FC<Props> = React.memo(({ stats, devices, recentLogs }) => {
    const kpis = [
        { label: 'Active Devices', value: `${stats.activeDevices} / ${stats.totalDevices}`, icon: HardDrive, color: 'text-blue-600' },
        { label: 'Mapped Employees', value: stats.totalMappings, icon: Users, color: 'text-emerald-600' },
        { label: 'Processed Today', value: stats.processedToday, icon: CheckCircle2, color: 'text-indigo-600' },
        { label: 'Pending / Failed Logs', value: `${stats.pendingLogs} / ${stats.failedLogs}`, icon: AlertTriangle, color: 'text-amber-600' },
    ];

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((k) => (
                    <Card key={k.label}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground">{k.label}</p>
                                <p className="text-2xl font-bold mt-1">{k.value}</p>
                            </div>
                            <k.icon className={`h-8 w-8 ${k.color} opacity-80`} />
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Device Health</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {devices.map((d) => (
                            <div key={d.id} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                                <div>
                                    <div className="font-medium">{d.name}</div>
                                    <div className="text-xs text-muted-foreground">{d.serial_number} {d.ip_address ? `• ${d.ip_address}` : ''}</div>
                                </div>
                                <Badge variant={d.is_active ? 'default' : 'secondary'}>
                                    {d.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                            </div>
                        ))}
                        {devices.length === 0 && <p className="text-xs text-muted-foreground">No devices configured.</p>}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <Clock className="h-4 w-4" /> Recent Punches
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {recentLogs.slice(0, 6).map((log) => (
                            <div key={log.id} className="flex items-center justify-between rounded-md border p-2 text-xs">
                                <div>
                                    <span className="font-medium">{log.user?.name || `Bio #${log.biometric_user_id}`}</span>
                                    <span className="text-muted-foreground ml-2">({log.device_sn})</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">{log.punch_time}</span>
                                    <Badge variant={log.status === 'processed' ? 'default' : log.status === 'failed' ? 'destructive' : 'secondary'}>
                                        {log.status}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                        {recentLogs.length === 0 && <p className="text-xs text-muted-foreground">No recent punches.</p>}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
});
