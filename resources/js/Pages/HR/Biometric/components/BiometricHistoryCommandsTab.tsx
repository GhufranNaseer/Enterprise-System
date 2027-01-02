import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { BiometricCommandItem, BiometricReportRow, BiometricSyncHistory, Paginated } from '../types';
import { PaginationBar } from './PaginationBar';

interface Props {
    mode: 'history' | 'commands' | 'reports';
    syncHistories: Paginated<BiometricSyncHistory>;
    commands: BiometricCommandItem[];
    reportRows: Paginated<BiometricReportRow>;
    employees: { id: number; name: string; email: string }[];
    canManageCommands: boolean;
    canExportReports: boolean;
}

export const BiometricHistoryCommandsTab: React.FC<Props> = React.memo(({
    mode,
    syncHistories,
    commands,
    reportRows,
    employees,
    canManageCommands,
    canExportReports,
}) => {
    const [hideEmpty, setHideEmpty] = useState(false);
    const [historyStatus, setHistoryStatus] = useState('all');
    const [reportDate, setReportDate] = useState('');
    const [reportUserId, setReportUserId] = useState('all');

    const applyHistoryFilter = (nextHide = hideEmpty, nextStatus = historyStatus) => {
        router.get('/biometric', {
            tab: 'history',
            hide_empty: nextHide ? 1 : 0,
            history_status: nextStatus,
        }, {
            preserveState: true,
            preserveScroll: true,
            only: ['syncHistories', 'filters'],
        });
    };

    if (mode === 'history') {
        return (
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <Checkbox checked={hideEmpty} onCheckedChange={(v) => { const b = !!v; setHideEmpty(b); applyHistoryFilter(b, historyStatus); }} />
                            Hide 0-Record Routine Polls
                        </label>
                        <Select value={historyStatus} onValueChange={(v) => { setHistoryStatus(v); applyHistoryFilter(hideEmpty, v); }}>
                            <SelectTrigger className="w-32 h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="success">Success</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="failed">Failed</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => router.post('/biometric/history/purge-empty', {}, { preserveScroll: true, only: ['syncHistories'] })}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Purge Empty History
                    </Button>
                </div>
                <Card>
                    <CardContent className="p-0 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="p-3">Sync Type</th>
                                    <th className="p-3">Fetched</th>
                                    <th className="p-3">Processed</th>
                                    <th className="p-3">Failed</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Finished At</th>
                                    <th className="p-3">Message</th>
                                </tr>
                            </thead>
                            <tbody>
                                {syncHistories.data.map((h) => (
                                    <tr key={h.id} className="border-b last:border-0">
                                        <td className="p-3 font-medium">{h.sync_type || 'auto'}</td>
                                        <td className="p-3">{h.records_fetched}</td>
                                        <td className="p-3">{h.records_processed}</td>
                                        <td className="p-3">{h.records_failed}</td>
                                        <td className="p-3"><Badge variant="secondary">{h.status}</Badge></td>
                                        <td className="p-3 text-xs text-muted-foreground">{h.finished_at || h.created_at}</td>
                                        <td className="p-3 text-xs text-muted-foreground max-w-xs truncate">{h.notes || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <PaginationBar currentPage={syncHistories.current_page} lastPage={syncHistories.last_page} total={syncHistories.total} pageParam="history_page" tab="history" onlyProp="syncHistories" />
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
        <div className="space-y-4">
            <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-medium">Biometric Punch Report</CardTitle>
                    {canExportReports && (
                        <a href="/biometric/reports/export">
                            <Button size="sm"><Download className="h-4 w-4 mr-1" /> Export CSV</Button>
                        </a>
                    )}
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                    <Input type="date" className="w-40" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
                    <div className="w-52">
                        <Combobox
                            value={reportUserId}
                            onValueChange={(v) => setReportUserId(v || 'all')}
                            options={[
                                { value: 'all', label: 'All Employees' },
                                ...employees.map((e) => ({ value: String(e.id), label: e.name })),
                            ]}
                            placeholder="All Employees"
                            searchPlaceholder="Search employee..."
                        />
                    </div>
                    <Button size="sm" variant="outline" onClick={() => router.get('/biometric', {
                        tab: 'reports',
                        report_date: reportDate,
                        report_user_id: reportUserId === 'all' ? '' : reportUserId,
                    }, { preserveState: true, preserveScroll: true, only: ['reportRows'] })}>
                        Apply Filters
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="p-3">Date</th>
                                <th className="p-3">Employee</th>
                                <th className="p-3">Punch In</th>
                                <th className="p-3">Punch Out</th>
                                <th className="p-3">Duration</th>
                                <th className="p-3">Flags</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reportRows.data.map((r) => (
                                <tr key={r.id} className="border-b last:border-0">
                                    <td className="p-3">{r.date}</td>
                                    <td className="p-3 font-medium">{r.employee}</td>
                                    <td className="p-3">{r.punch_in}</td>
                                    <td className="p-3">{r.punch_out}</td>
                                    <td className="p-3">{r.duration}</td>
                                    <td className="p-3 space-x-1">
                                        {r.late && <Badge variant="destructive">Late</Badge>}
                                        {r.half_day && <Badge variant="secondary">Half Day</Badge>}
                                        {!r.late && !r.half_day && <Badge variant="outline">On Time</Badge>}
                                    </td>
                                </tr>
                            ))}
                            {reportRows.data.length === 0 && (
                                <tr><td colSpan={6} className="p-4 text-center text-xs text-muted-foreground">No biometric attendance records found.</td></tr>
                            )}
                        </tbody>
                    </table>
                    <PaginationBar currentPage={reportRows.current_page} lastPage={reportRows.last_page} total={reportRows.total} pageParam="report_page" tab="reports" onlyProp="reportRows" />
                </CardContent>
            </Card>
        </div>
    );
});
