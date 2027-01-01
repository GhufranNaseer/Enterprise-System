import { Head, router } from '@inertiajs/react';
import { Calendar, Clock, MapPin, Settings as SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/erp/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import { AttendanceSettingsPanel } from './components/AttendanceSettingsPanel';
import { BusinessAddressesPanel } from './components/BusinessAddressesPanel';
import { LeaveGeneralSettingsPanel } from './components/LeaveGeneralSettingsPanel';
import { LeaveTypeFormDrawer } from './components/LeaveTypeFormDrawer';
import { LeaveTypesPanel } from './components/LeaveTypesPanel';
import type { LeaveTypeItem, SettingsPageProps } from './types';

export default function SettingsIndex({
    tab,
    attendanceSetting,
    leaveSetting,
    leaveTypes,
    businessAddresses = [],
    shifts,
    departments = [],
    designations = [],
    roles = [],
    can,
}: SettingsPageProps) {
    const canManageAttendance = can?.manage_attendance ?? true;
    const canManageLeaves = can?.manage_leaves ?? true;
    const canManageCompany = (can as Record<string, boolean> | undefined)?.manage_company ?? canManageAttendance;

    const [activeTab, setActiveTab] = useState<'attendance' | 'leaves' | 'leave_types' | 'business_addresses'>(tab);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);

    const switchTab = (next: string) => {
        const valid = next as 'attendance' | 'leaves' | 'leave_types' | 'business_addresses';
        setActiveTab(valid);
        router.get('/settings', { tab: valid }, { preserveState: true, replace: true });
    };

    const openCreateDrawer = () => {
        setEditingType(null);
        setDrawerOpen(true);
    };

    const openEditDrawer = (lt: LeaveTypeItem) => {
        setEditingType(lt);
        setDrawerOpen(true);
    };

    return (
        <AppLayout>
            <Head title="System Settings" />
            <div className="space-y-5">
                <PageHeader
                    title="System Settings"
                    description="Centralized configuration for Attendance Policy, Deduction Ratios, Geo/IP Security, Leave Cycle Rules, and Global Leave Quotas"
                    breadcrumbs={[{ label: 'System' }, { label: 'Settings' }]}
                />

                <Tabs value={activeTab} onValueChange={switchTab} className="space-y-5">
                    <TabsList aria-label="System settings categories" className="w-fit max-w-full">
                        {canManageAttendance && (
                            <TabsTrigger value="attendance">
                                <Clock className="h-3.5 w-3.5" />
                                Attendance Settings
                            </TabsTrigger>
                        )}
                        {canManageLeaves && (
                            <TabsTrigger value="leave_types">
                                <Calendar className="h-3.5 w-3.5" />
                                Leaves Type Settings ({leaveTypes.length})
                            </TabsTrigger>
                        )}
                        {canManageLeaves && (
                            <TabsTrigger value="leaves">
                                <SettingsIcon className="h-3.5 w-3.5" />
                                Leaves General Settings
                            </TabsTrigger>
                        )}
                        {canManageCompany && (
                            <TabsTrigger value="business_addresses">
                                <MapPin className="h-3.5 w-3.5" />
                                Business Addresses ({businessAddresses.length})
                            </TabsTrigger>
                        )}
                    </TabsList>

                    {canManageAttendance && (
                        <TabsContent value="attendance">
                            <AttendanceSettingsPanel attendanceSetting={attendanceSetting} shifts={shifts} />
                        </TabsContent>
                    )}

                    {canManageLeaves && (
                        <TabsContent value="leave_types">
                            <LeaveTypesPanel
                                leaveTypes={leaveTypes}
                                departments={departments}
                                designations={designations}
                                roles={roles}
                                onCreate={openCreateDrawer}
                                onEdit={openEditDrawer}
                            />
                        </TabsContent>
                    )}

                    {canManageLeaves && (
                        <TabsContent value="leaves">
                            <LeaveGeneralSettingsPanel leaveSetting={leaveSetting} />
                        </TabsContent>
                    )}

                    {canManageCompany && (
                        <TabsContent value="business_addresses">
                            <BusinessAddressesPanel addresses={businessAddresses} />
                        </TabsContent>
                    )}
                </Tabs>

                <LeaveTypeFormDrawer
                    open={drawerOpen}
                    onOpenChange={setDrawerOpen}
                    editingType={editingType}
                    departments={departments}
                    designations={designations}
                    roles={roles}
                />
            </div>
        </AppLayout>
    );
}
