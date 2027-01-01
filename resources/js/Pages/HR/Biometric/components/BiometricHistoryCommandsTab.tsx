import React from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Download, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { BiometricCommandItem, BiometricSyncHistory } from '../types';

interface Props {
    mode: 'history' | 'commands' | 'reports';
    syncHistories: BiometricSyncHistory[];
    commands: BiometricCommandItem[];
    canManageCommands: boolean;
    canExportReports: boolean;
}

export const BiometricHistoryCommandsTab: React.FC<Props> = React.memo(({ mode, syncHistories, commands, canManageCommands, canExportReports }) => {
    if (mode === 'history') {
        return (
            <div className="space-y-3">
                <div className="flex justify-end">
                    <Button size="sm" variant="outline" onClick={() => router.post('/biometric/history/purge-empty', {}, { preserveScroll: true, only: ['syncHistories'] })}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Purge Empty History
                    </Button>
                </div>
                <Card>
                    <CardContent className="p-0 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="p-3">Device</th>
                                    <th className="p-3">Fetched</th>
                                    <th className="p-3">Processed</th>
                                    <th className="p-3">Failed</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {syncHistories.map((h) => (
                                    <tr key={h.id} className="border-b last:border-0">
                                        <td className="p-3 font-medium">{h.device?.name || h.device_sn || 'Device'}</td>
                                        <td className="p-3">{h.records_fetched}</td>
                                        <td className="p-3">{h.records_processed}</td>
                                        <td className="p-3">{h.records_failed}</td>
                                        <td className="p-3"><Badge variant="secondary">{h.status}</Badge></td>
                                        <td className="p-3 text-xs text-muted-foreground">{h.created_at}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (mode === 'commands') {
        return (
            <Card>
                <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="p-3">Device</th>
                                <th className="p-3">Command</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Created</th>
                                {canManageCommands && <th className="p-3 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {commands.map((c) => (
                                <tr key={c.id} className="border-b last:border-0">
                                    <td className="p-3 font-medium">{c.device?.name || `Device #${c.biometric_device_id}`}</td>
                                    <td className="p-3">{c.command}</td>
                                    <td className="p-3"><Badge variant="secondary">{c.status}</Badge></td>
                                    <td className="p-3 text-xs text-muted-foreground">{c.created_at}</td>
                                    {canManageCommands && (
                                        <td className="p-3 text-right space-x-1">
                                            <Button size="sm" variant="outline" onClick={() => router.post(`/biometric/commands/${c.id}/retry`, {}, { preserveScroll: true, only: ['commands'] })}>
                                                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Retry
                                            </Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => router.post(`/biometric/commands/${c.id}/cancel`, {}, { preserveScroll: true, only: ['commands'] })}>
                                                <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                                            </Button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                            {commands.length === 0 && (
                                <tr><td colSpan={5} className="p-4 text-center text-xs text-muted-foreground">No device commands queued.</td></tr>
                            )}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Biometric Attendance Reports</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Export recent biometric punch logs and employee mappings as CSV.</p>
                {canExportReports && (
                    <a href="/biometric/reports/export">
                        <Button size="sm">
                            <Download className="h-4 w-4 mr-1" /> Export CSV
                        </Button>
                    </a>
                )}
            </CardContent>
        </Card>
    );
});
