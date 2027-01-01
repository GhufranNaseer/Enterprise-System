import { Head, Link, router } from '@inertiajs/react';
import { CalendarClock, Clock, Plus, RefreshCw, Settings as SettingsIcon, Users } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/erp/PageHeader';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import { ShiftCardsPanel } from './components/ShiftCardsPanel';
import { ShiftChangeRequestsPanel } from './components/ShiftChangeRequestsPanel';
import { ShiftRosterMatrix } from './components/ShiftRosterMatrix';
import type { ShiftRow, ShiftsPageProps } from './types';

export default function ShiftsIndex({
    tab,
    month,
    year,
    shifts,
    roster,
    shiftChangeRequests = [],
    allowShiftChange = true,
    filters,
    options,
    can,
}: ShiftsPageProps) {
    const [activeTab, setActiveTab] = useState<'shifts' | 'roster' | 'change_requests'>(tab);
    const [shiftDrawerOpen, setShiftDrawerOpen] = useState(false);
    const [editingShift, setEditingShift] = useState<ShiftRow | null>(null);
    const [bulkOpen, setBulkOpen] = useState(false);

    const switchTab = (next: string) => {
        const valid = next as 'shifts' | 'roster' | 'change_requests';
        setActiveTab(valid);
        router.get('/shifts', { tab: valid, month, year }, { preserveState: true, replace: true, only: ['roster', 'filters', 'month', 'year', 'tab'] });
    };

    const openCreateShift = () => {
        setEditingShift(null);
        setShiftDrawerOpen(true);
    };

    const openEditShift = (shift: ShiftRow) => {
        setEditingShift(shift);
        setShiftDrawerOpen(true);
    };

    return (
        <AppLayout>
            <Head title="Shifts & Roster" />

            <PageHeader
                title="Shifts & Employee Roster"
                description="Manage work shift definitions, default shift timings, and monthly employee shift schedules synced with Attendance."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Shifts & Roster' },
                ]}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {can.manage_settings && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/settings?tab=attendance">
                                    <SettingsIcon className="mr-1.5 h-3.5 w-3.5" />
                                    Attendance Policy
                                </Link>
                            </Button>
                        )}
                        {can.manage && activeTab === 'roster' && (
                            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
                                <Users className="mr-1.5 h-3.5 w-3.5" />
                                Bulk Assign Roster
                            </Button>
                        )}
                        {can.manage && (
                            <Button size="sm" onClick={openCreateShift}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                New Shift
                            </Button>
                        )}
                    </div>
                }
            />

            <Tabs value={activeTab} onValueChange={switchTab} className="space-y-4">
                <TabsList aria-label="Shifts and roster views" className="w-fit max-w-full">
                    {can.view_roster && (
                        <TabsTrigger value="roster">
                            <CalendarClock className="h-3.5 w-3.5" />
                            Shift Roster ({roster.rosterRows.length})
                        </TabsTrigger>
                    )}
                    <TabsTrigger value="shifts">
                        <Clock className="h-3.5 w-3.5" />
                        Configured Shifts ({shifts.length})
                    </TabsTrigger>
                    <TabsTrigger value="change_requests">
                        <RefreshCw className="h-3.5 w-3.5" />
                        Change Requests ({shiftChangeRequests.length})
                    </TabsTrigger>
                </TabsList>

                {can.view_roster && (
                    <TabsContent value="roster">
                        <ShiftRosterMatrix
                            month={month}
                            year={year}
                            shifts={shifts}
                            roster={roster}
                            filters={filters}
                            options={options}
                            canManage={can.manage}
                            bulkOpen={bulkOpen}
                            onBulkOpenChange={setBulkOpen}
                        />
                    </TabsContent>
                )}

                <TabsContent value="shifts">
                    <ShiftCardsPanel
                        shifts={shifts}
                        canManage={can.manage}
                        drawerOpen={shiftDrawerOpen}
                        onDrawerOpenChange={setShiftDrawerOpen}
                        editingShift={editingShift}
                        onEditShift={openEditShift}
                    />
                </TabsContent>

                <TabsContent value="change_requests">
                    <ShiftChangeRequestsPanel
                        requests={shiftChangeRequests}
                        shifts={shifts}
                        allowShiftChange={allowShiftChange}
                    />
                </TabsContent>
            </Tabs>
        </AppLayout>
    );
}
