import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import { AppLayout } from '@/layouts/AppLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BiometricPageProps } from './types';
import { BiometricDashboardTab } from './components/BiometricDashboardTab';
import { BiometricDevicesTab } from './components/BiometricDevicesTab';
import { BiometricMappingsTab } from './components/BiometricMappingsTab';
import { BiometricLogsTab } from './components/BiometricLogsTab';
import { BiometricHistoryCommandsTab } from './components/BiometricHistoryCommandsTab';
import { PaginationBar } from './components/PaginationBar';

export default function BiometricIndex({
    activeTab,
    stats,
    devices,
    mappings,
    machineUsers,
    mappingStats,
    unmappedEmployees = [],
    reportRows,
    rawLogs,
    syncHistories,
    commands,
    errorLogs = [],
    can,
    filters,
    employees = [],
}: BiometricPageProps) {
    const [tab, setTab] = useState(activeTab || 'dashboard');

    const handleTabChange = (next: string) => {
        setTab(next);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', next);
        window.history.replaceState({}, '', url.toString());
    };

    return (
        <AppLayout title="Biometric">
            <Head title="Biometric" />
            <div className="p-4 md:p-6 space-y-4">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">Biometric Attendance</h1>
                    <p className="text-xs text-muted-foreground">ZKTeco devices, employee mappings, raw punch logs, commands, and reports.</p>
                </div>

                <Tabs value={tab} onValueChange={handleTabChange}>
                    <TabsList className="flex flex-wrap h-auto gap-1">
                        {can.view_dashboard && <TabsTrigger value="dashboard">Dashboard</TabsTrigger>}
                        {can.view_devices && <TabsTrigger value="devices">Devices ({devices.length})</TabsTrigger>}
                        {can.view_mappings && <TabsTrigger value="machine-users">Machine Users ({machineUsers.total})</TabsTrigger>}
                        {can.view_mappings && <TabsTrigger value="mappings">Mappings ({mappings.length})</TabsTrigger>}
                        {can.view_logs && <TabsTrigger value="logs">Raw Logs ({rawLogs.total})</TabsTrigger>}
                        {can.view_history && <TabsTrigger value="history">Sync History</TabsTrigger>}
                        {can.view_commands && <TabsTrigger value="commands">Commands ({commands.length})</TabsTrigger>}
                        {can.view_logs && <TabsTrigger value="errors">Error Logs ({errorLogs.total})</TabsTrigger>}
                        {can.view_reports && <TabsTrigger value="reports">Reports</TabsTrigger>}
                    </TabsList>

                    {can.view_dashboard && (
                        <TabsContent value="dashboard">
                            <BiometricDashboardTab stats={stats} devices={devices} recentLogs={rawLogs.data} />
                        </TabsContent>
                    )}
                    {can.view_devices && (
                        <TabsContent value="devices">
                            <BiometricDevicesTab devices={devices} totalMappings={mappings.length} canManage={can.manage_devices} />
                        </TabsContent>
                    )}
                    {can.view_mappings && (
                        <TabsContent value="machine-users">
                            <BiometricMappingsTab mode="machine-users" mappings={mappings} machineUsers={machineUsers} mappingStats={mappingStats} unmappedEmployees={unmappedEmployees} devices={devices} employees={employees} canManage={can.manage_mappings} />
                        </TabsContent>
                    )}
                    {can.view_mappings && (
                        <TabsContent value="mappings">
                            <BiometricMappingsTab mode="mappings" mappings={mappings} machineUsers={machineUsers} mappingStats={mappingStats} unmappedEmployees={unmappedEmployees} devices={devices} employees={employees} canManage={can.manage_mappings} />
                        </TabsContent>
                    )}
                    {can.view_logs && (
                        <TabsContent value="logs">
                            <BiometricLogsTab rawLogs={rawLogs} devices={devices} filters={filters} canReprocess={can.reprocess_logs} />
                        </TabsContent>
                    )}
                    {can.view_history && (
                        <TabsContent value="history">
                            <BiometricHistoryCommandsTab mode="history" syncHistories={syncHistories} commands={commands} reportRows={reportRows} employees={employees} canManageCommands={can.manage_commands} canExportReports={can.export_reports} />
                        </TabsContent>
                    )}
                    {can.view_commands && (
                        <TabsContent value="commands">
                            <BiometricHistoryCommandsTab mode="commands" syncHistories={syncHistories} commands={commands} reportRows={reportRows} employees={employees} canManageCommands={can.manage_commands} canExportReports={can.export_reports} />
                        </TabsContent>
                    )}
                    {can.view_logs && (
                        <TabsContent value="errors">
                            <div className="rounded-md border bg-card p-0 overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="p-3">Raw Log #</th>
                                            <th className="p-3">Type</th>
                                            <th className="p-3">Message</th>
                                            <th className="p-3">Time</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {errorLogs.data.map((e) => (
                                            <tr key={e.id} className="border-b last:border-0">
                                                <td className="p-3 font-medium">#{e.biometric_raw_log_id ?? '-'}</td>
                                                <td className="p-3 text-xs">{e.error_type}</td>
                                                <td className="p-3 text-xs text-destructive">{e.error_message}</td>
                                                <td className="p-3 text-xs text-muted-foreground">{e.created_at}</td>
                                            </tr>
                                        ))}
                                        {errorLogs.data.length === 0 && (
                                            <tr><td colSpan={4} className="p-4 text-center text-xs text-muted-foreground">No biometric error logs.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                                <PaginationBar currentPage={errorLogs.current_page} lastPage={errorLogs.last_page} total={errorLogs.total} pageParam="errors_page" tab="errors" onlyProp="errorLogs" />
                            </div>
                        </TabsContent>
                    )}
                    {can.view_reports && (
                        <TabsContent value="reports">
                            <BiometricHistoryCommandsTab mode="reports" syncHistories={syncHistories} commands={commands} reportRows={reportRows} employees={employees} canManageCommands={can.manage_commands} canExportReports={can.export_reports} />
                        </TabsContent>
                    )}
                </Tabs>
            </div>
        </AppLayout>
    );
}
