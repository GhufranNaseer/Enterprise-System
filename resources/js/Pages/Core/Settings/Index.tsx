import { Head, router } from '@inertiajs/react';
import { Bell, Building2, Calendar, CalendarClock, Clock, LayoutGrid, Mail, MapPin, Settings as SettingsIcon, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/erp/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import { AttendanceSettingsPanel } from './components/AttendanceSettingsPanel';
import { BusinessAddressesPanel } from './components/BusinessAddressesPanel';
import { CompanySettingsPanel } from './components/CompanySettingsPanel';
import { LeaveGeneralSettingsPanel } from './components/LeaveGeneralSettingsPanel';
import { LeaveTypeFormDrawer } from './components/LeaveTypeFormDrawer';
import { LeaveTypesPanel } from './components/LeaveTypesPanel';
import { ModuleSettingsPanel } from './components/ModuleSettingsPanel';
import { NotificationSettingsPanel } from './components/NotificationSettingsPanel';
import { ProfileSecurityPanel } from './components/ProfileSecurityPanel';
import { ShiftSettingsPanel, type ShiftSettingRow } from './components/ShiftSettingsPanel';
import { SmtpSettingsPanel } from './components/SmtpSettingsPanel';
import type { LeaveTypeItem, SettingsPageProps } from './types';

export default function SettingsIndex({
    tab,
    attendanceSetting,
    leaveSetting,
    leaveTypes,
    businessAddresses = [],
    companySetting,
    moduleSettings = { admin: [], employee: [], client: [] },
    profileUser,
    smtpSetting,
    notificationEvents = [],
    shifts,
    departments = [],
    designations = [],
    roles = [],
    can,
}: SettingsPageProps) {
    const canManageAttendance = can?.manage_attendance ?? true;
    const canManageLeaves = can?.manage_leaves ?? true;
    const canManageCompany = (can as Record<string, boolean> | undefined)?.manage_company ?? canManageAttendance;

    const [activeTab, setActiveTab] = useState<'attendance' | 'leaves' | 'leave_types' | 'business_addresses' | 'company' | 'profile' | 'modules' | 'smtp' | 'notifications'>(tab);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);

    const switchTab = (next: string) => {
        const valid = next as 'attendance' | 'leaves' | 'leave_types' | 'business_addresses' | 'company' | 'profile' | 'modules' | 'smtp' | 'notifications';
        setActiveTab(valid);
        window.history.replaceState({}, '', `/settings?tab=${valid}`);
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
                        {canManageAttendance && (
                            <TabsTrigger value="shifts">
                                <CalendarClock className="h-3.5 w-3.5" />
                                Shift Settings ({shifts.length})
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
                        {canManageCompany && (
                            <TabsTrigger value="company">
                                <Building2 className="h-3.5 w-3.5" />
                                Company & App
                            </TabsTrigger>
                        )}
                        {canManageCompany && (
                            <TabsTrigger value="modules">
                                <LayoutGrid className="h-3.5 w-3.5" />
                                Modules
                            </TabsTrigger>
                        )}
                        {canManageCompany && (
                            <TabsTrigger value="smtp">
                                <Mail className="h-3.5 w-3.5" />
                                Email / SMTP
                            </TabsTrigger>
                        )}
                        {canManageCompany && (
                            <TabsTrigger value="notifications">
                                <Bell className="h-3.5 w-3.5" />
                                Notifications
                            </TabsTrigger>
                        )}
                        <TabsTrigger value="profile">
                            <UserCheck className="h-3.5 w-3.5" />
                            Profile & Security
                        </TabsTrigger>
                        <a href="/tickets/settings" className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                            Ticket Settings →
                        </a>
                    </TabsList>

                    {canManageAttendance && (
                        <TabsContent value="attendance">
                            <AttendanceSettingsPanel attendanceSetting={attendanceSetting} shifts={shifts} />
                        </TabsContent>
                    )}
                    {canManageAttendance && (
                        <TabsContent value="shifts">
                            <ShiftSettingsPanel
                                shifts={shifts as unknown as ShiftSettingRow[]}
                                defaultShiftId={attendanceSetting.default_shift_id}
                            />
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

                    {canManageCompany && companySetting && (
                        <TabsContent value="company">
                            <CompanySettingsPanel companySetting={companySetting} />
                        </TabsContent>
                    )}

                    {canManageCompany && (
                        <TabsContent value="modules">
                            <ModuleSettingsPanel modules={moduleSettings} />
                        </TabsContent>
                    )}

                    {canManageCompany && smtpSetting && (
                        <TabsContent value="smtp">
                            <SmtpSettingsPanel smtpSetting={smtpSetting} />
                        </TabsContent>
                    )}

                    {canManageCompany && (
                        <TabsContent value="notifications">
                            <NotificationSettingsPanel events={notificationEvents} />
                        </TabsContent>
                    )}

                    {profileUser && (
                        <TabsContent value="profile">
                            <ProfileSecurityPanel profileUser={profileUser} />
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
