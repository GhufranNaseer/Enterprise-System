import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    CalendarClock,
    Clock,
    FileText,
    KeyRound,
    Mail,
    Phone,
    RotateCcw,
    ShieldAlert,
    User as UserIcon,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmployeeLeaveQuotasPanel } from '@/components/erp/EmployeeLeaveQuotasPanel';
import { PageHeader } from '@/components/erp/PageHeader';
import { Input } from '@/components/ui/input';
import {
    PermissionMatrixTable,
    type PermissionSlotItem,
    type ScopeValue,
} from '@/components/erp/PermissionMatrixTable';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import { EmployeeContactsPanel } from './components/EmployeeContactsPanel';
import { EmployeeDocumentsPanel } from './components/EmployeeDocumentsPanel';
import type { EmployeeShowProps } from './types';

export default function EmployeeShow({
    tab,
    employee,
    directReports = [],
    documents,
    contacts,
    quotas,
    leaves,
    leaveStats,
    attendances = [],
    attendanceStats,
    shifts,
    skills = [],
    appreciations = [],
    passports = [],
    visas = [],
    tickets = [],
    activities = [],
    permissionModules,
    roles,
    can,
}: EmployeeShowProps & {
    skills?: string[];
    appreciations?: { id: number; award_title: string; color_code?: string; award_date: string; summary?: string }[];
    passports?: { id: number; passport_number: string; issue_date?: string; expiry_date?: string; country_name?: string }[];
    visas?: { id: number; visa_number: string; issue_date?: string; expiry_date?: string; country_name?: string }[];
    tickets?: { id: number; ticket_number: string; subject: string; status: string; priority: string }[];
    activities?: { type: string; title: string; date: string; meta?: string }[];
}) {
    const [activeTab, setActiveTab] = useState(tab || 'profile');
    const [savingPermId, setSavingPermId] = useState<number | null>(null);
    const [resetting, setResetting] = useState(false);
    const [skillInput, setSkillInput] = useState('');
    const [passportNumber, setPassportNumber] = useState('');
    const [passportExpiry, setPassportExpiry] = useState('');
    const [visaNumber, setVisaNumber] = useState('');
    const [visaExpiry, setVisaExpiry] = useState('');

    const handleTabChange = (next: string) => {
        setActiveTab(next);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', next);
        window.history.replaceState({}, '', url.toString());
    };

    const handleScopeChange = (perm: PermissionSlotItem, newScope: ScopeValue) => {
        if (employee.is_admin) return;
        setSavingPermId(perm.id);
        router.post(
            `/employees/${employee.id}/permissions`,
            { permission_id: perm.id, scope: newScope },
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Updated "${perm.display_name}" to ${newScope.toUpperCase()}.`),
                onError: () => toast.error('Failed to update permission.'),
                onFinish: () => setSavingPermId(null),
            },
        );
    };

    return (
        <AppLayout>
            <Head title={`${employee.name} · Employee Profile`} />

            <PageHeader
                title={employee.name}
                description={`${employee.employee_code} · ${employee.designation} · ${employee.department}`}
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Employees', href: '/employees' },
                    { label: employee.name },
                ]}
                actions={
                    <div className="flex items-center gap-2">
                        {can.change_role ? (
                            <Select
                                value={employee.role}
                                onValueChange={(newRole) => {
                                    if (newRole === employee.role) return;
                                    router.patch(
                                        `/employees/${employee.id}/role`,
                                        { role: newRole },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => toast.success(`Role updated to ${newRole}.`),
                                        },
                                    );
                                }}
                            >
                                <SelectTrigger className="h-8 w-[180px] text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {roles.map((r) => (
                                        <SelectItem key={r.id} value={r.name} className="text-xs">
                                            {r.display_name || r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        ) : (
                            <Badge variant="outline">{employee.role_label}</Badge>
                        )}
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/employees">
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
                            </Link>
                        </Button>
                    </div>
                }
            />

            <Card className="mb-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <Avatar className="h-14 w-14">
                            {employee.image_url && <AvatarImage src={employee.image_url} alt={employee.name} />}
                            <AvatarFallback className="text-sm font-semibold">{employee.initials}</AvatarFallback>
                        </Avatar>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-base font-semibold text-foreground">{employee.name}</h2>
                                <Badge variant={employee.status === 'active' ? 'success' : 'secondary'}>{employee.status}</Badge>
                                <Badge variant="outline">{employee.role_label}</Badge>
                                {employee.is_on_probation && <Badge variant="warning">On Probation</Badge>}
                                {employee.is_on_notice && <Badge variant="danger">Notice Period</Badge>}
                                {employee.customised_permissions && <Badge variant="warning">Custom Permissions</Badge>}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1">
                                    <Mail className="h-3.5 w-3.5" /> {employee.email || '—'}
                                </span>
                                {employee.mobile && (
                                    <span className="inline-flex items-center gap-1">
                                        <Phone className="h-3.5 w-3.5" /> {employee.mobile}
                                    </span>
                                )}
                                <span>Reporting To: <strong className="text-foreground">{employee.reporting_manager}</strong></span>
                                <span>Joined: <strong className="text-foreground">{employee.joining_date}</strong></span>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full min-w-0 space-y-4">
                <TabsList aria-label="Employee profile tabs" className="w-full justify-start">
                    <TabsTrigger value="profile">
                        <UserIcon className="mr-1.5 h-3.5 w-3.5" /> Profile
                    </TabsTrigger>
                    <TabsTrigger value="tickets">Tickets ({tickets.length})</TabsTrigger>
                    <TabsTrigger value="appreciations">Appreciations ({appreciations.length})</TabsTrigger>
                    <TabsTrigger value="immigration">Immigration</TabsTrigger>
                    <TabsTrigger value="activity">Activity</TabsTrigger>
                    <TabsTrigger value="attendance">
                        <Clock className="mr-1.5 h-3.5 w-3.5" /> Attendance ({attendanceStats?.total ?? attendances.length})
                    </TabsTrigger>
                    <TabsTrigger value="leaves">
                        <Calendar className="mr-1.5 h-3.5 w-3.5" /> Leaves ({leaveStats?.total ?? leaves.length})
                    </TabsTrigger>
                    {can.view_leaves_quota && <TabsTrigger value="quotas">Leaves Quota ({quotas.length})</TabsTrigger>}
                    {(can.view_documents ?? true) && (
                        <TabsTrigger value="documents">
                            <FileText className="mr-1.5 h-3.5 w-3.5" /> Documents ({documents.length})
                        </TabsTrigger>
                    )}
                    <TabsTrigger value="contacts">Emergency Contacts ({contacts.length})</TabsTrigger>
                    {(can.view_shifts ?? true) && (
                        <TabsTrigger value="shifts">
                            <CalendarClock className="mr-1.5 h-3.5 w-3.5" /> Shift Roster
                        </TabsTrigger>
                    )}
                    {can.manage_permissions && (
                        <TabsTrigger value="permissions">
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" /> Permissions
                        </TabsTrigger>
                    )}
                </TabsList>

                <TabsContent value="profile">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card className="divide-y divide-border">
                            <div className="px-4 py-2.5 bg-muted/40 text-xs font-semibold">Employment &amp; Lifecycle</div>
                            {[
                                ['Employee ID', employee.employee_code],
                                ['Department', employee.department],
                                ['Designation', employee.designation],
                                ['User Role', employee.role_label],
                                ['Reporting To', employee.reporting_manager],
                                ['Employment Type', employee.employment_type.replace('_', ' ')],
                                ['Joining Date', employee.joining_date],
                                ['Probation End Date', employee.probation_end_date || '—'],
                                [
                                    'Notice Period',
                                    employee.notice_period_start_date
                                        ? `${employee.notice_period_start_date} → ${employee.notice_period_end_date || '…'}`
                                        : '—',
                                ],
                                ['Exit / Last Date', employee.last_date || '—'],
                                ['Extension No', employee.extension_no],
                            ].map(([label, val]) => (
                                <div key={label} className="flex items-center justify-between px-4 py-2.5 text-xs">
                                    <span className="text-muted-foreground">{label}</span>
                                    <span className="font-medium capitalize text-foreground">{val}</span>
                                </div>
                            ))}
                        </Card>

                        <Card className="divide-y divide-border">
                            <div className="px-4 py-2.5 bg-muted/40 text-xs font-semibold">Personal Details</div>
                            {[
                                ['Full Name', employee.name],
                                ['Email', employee.email || '—'],
                                ['Mobile', employee.mobile || '—'],
                                ['Gender', employee.gender],
                                ['Date of Birth', employee.date_of_birth],
                                ['Marital Status', employee.marital_status],
                                ['CNIC / Passport', employee.cnic_passport],
                                ['Father / Husband Name', employee.father_husband_name],
                                ['Country', employee.country],
                                ['Address', employee.address],
                            ].map(([label, val]) => (
                                <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                                    <span className="text-muted-foreground shrink-0">{label}</span>
                                    <span className="font-medium text-right text-foreground">{val}</span>
                                </div>
                            ))}
                        </Card>

                        {directReports.length > 0 && (
                            <Card className="divide-y divide-border lg:col-span-2">
                                <div className="flex items-center gap-1.5 px-4 py-2.5 bg-muted/40 text-xs font-semibold">
                                    <Users className="h-3.5 w-3.5" /> Direct Reports ({directReports.length})
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3.5">
                                    {directReports.map((dr) => (
                                        <Link
                                            key={dr.id}
                                            href={`/employees/${dr.id}`}
                                            className="flex items-center gap-2.5 rounded-md border border-border p-2.5 hover:bg-accent/50 transition-colors"
                                        >
                                            <Avatar className="h-8 w-8 shrink-0">
                                                {dr.image_url && <AvatarImage src={dr.image_url} alt={dr.name} />}
                                                <AvatarFallback className="text-[10px]">{dr.initials}</AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-xs font-semibold truncate">{dr.name}</div>
                                                <div className="text-[11px] text-muted-foreground truncate">{dr.designation}</div>
                                            </div>
                                            <Badge variant={dr.status === 'active' ? 'success' : 'secondary'} className="text-[10px]">
                                                {dr.status}
                                            </Badge>
                                        </Link>
                                    ))}
                                </div>
                            </Card>
                        )}
                        <Card className="lg:col-span-2 p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold">Skills ({skills.length})</span>
                                {can.edit_profile && (
                                    <form
                                        className="flex items-center gap-2"
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            const next = skillInput.trim();
                                            if (!next || skills.includes(next)) return;
                                            router.post(
                                                `/employees/${employee.id}/skills`,
                                                { skills: [...skills, next] },
                                                {
                                                    preserveScroll: true,
                                                    onSuccess: () => {
                                                        toast.success('Skill added.');
                                                        setSkillInput('');
                                                    },
                                                },
                                            );
                                        }}
                                    >
                                        <Input
                                            value={skillInput}
                                            onChange={(e) => setSkillInput(e.target.value)}
                                            placeholder="Add skill..."
                                            className="h-7 w-40 text-xs"
                                        />
                                        <Button type="submit" size="sm" className="h-7 text-xs">
                                            Add
                                        </Button>
                                    </form>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {skills.length === 0 ? (
                                    <span className="text-xs text-muted-foreground">No skills added yet.</span>
                                ) : (
                                    skills.map((sk) => (
                                        <Badge key={sk} variant="secondary" className="text-xs gap-1">
                                            {sk}
                                            {can.edit_profile && (
                                                <button
                                                    type="button"
                                                    className="ml-1 text-muted-foreground hover:text-destructive"
                                                    onClick={() =>
                                                        router.post(
                                                            `/employees/${employee.id}/skills`,
                                                            { skills: skills.filter((s) => s !== sk) },
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </Badge>
                                    ))
                                )}
                            </div>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="attendance" className="space-y-3">
                    {attendanceStats && (
                        <div className="flex flex-wrap gap-2 text-xs">
                            <Badge variant="outline">Total Records: <strong className="ml-1">{attendanceStats.total}</strong></Badge>
                            <Badge variant="warning">Late: <strong className="ml-1">{attendanceStats.late}</strong></Badge>
                            <Badge variant="secondary">Half Day: <strong className="ml-1">{attendanceStats.half_day}</strong></Badge>
                        </div>
                    )}
                    <Card className="overflow-hidden">
                        {attendances.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No attendance records found.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Date</th>
                                            <th className="px-4 py-2.5 font-semibold">Clock In (PKT)</th>
                                            <th className="px-4 py-2.5 font-semibold">Clock Out (PKT)</th>
                                            <th className="px-4 py-2.5 font-semibold">Shift</th>
                                            <th className="px-4 py-2.5 font-semibold">Flags</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {attendances.map((a) => (
                                            <tr key={a.id}>
                                                <td className="px-4 py-2.5 font-medium">{a.date}</td>
                                                <td className="px-4 py-2.5 tabular-nums">{a.clock_in}</td>
                                                <td className="px-4 py-2.5 tabular-nums">{a.clock_out}</td>
                                                <td className="px-4 py-2.5">{a.shift}</td>
                                                <td className="px-4 py-2.5 space-x-1">
                                                    {a.late && <Badge variant="warning" className="text-[10px]">Late</Badge>}
                                                    {a.half_day && <Badge variant="secondary" className="text-[10px]">Half Day</Badge>}
                                                    {!a.late && !a.half_day && <Badge variant="success" className="text-[10px]">On Time</Badge>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </TabsContent>

                <TabsContent value="leaves">
                    <Card className="overflow-hidden">
                        {leaves.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No leave history recorded.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Leave Type</th>
                                            <th className="px-4 py-2.5 font-semibold">Date</th>
                                            <th className="px-4 py-2.5 font-semibold">Duration</th>
                                            <th className="px-4 py-2.5 font-semibold">Reason</th>
                                            <th className="px-4 py-2.5 font-semibold">Approver</th>
                                            <th className="px-4 py-2.5 font-semibold">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {leaves.map((l) => (
                                            <tr key={l.id}>
                                                <td className="px-4 py-2.5 font-medium">
                                                    <span className="inline-flex items-center gap-2">
                                                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                                                        {l.type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2.5">{l.date}</td>
                                                <td className="px-4 py-2.5 capitalize">{l.duration}</td>
                                                <td className="px-4 py-2.5 max-w-xs truncate">{l.reason || '—'}</td>
                                                <td className="px-4 py-2.5">{l.approver}</td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>
                                                        {l.status}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </TabsContent>

                {can.view_leaves_quota && (
                    <TabsContent value="quotas">
                        <EmployeeLeaveQuotasPanel employeeId={employee.id} quotas={quotas} canUpdate={Boolean(can.update_leaves_quota)} />
                    </TabsContent>
                )}

                <TabsContent value="documents">
                    <EmployeeDocumentsPanel
                        employeeId={employee.id}
                        documents={documents}
                        canAdd={can.manage_documents}
                        canEdit={Boolean(can.edit_documents ?? can.manage_documents)}
                        canDelete={Boolean(can.delete_documents ?? can.manage_documents)}
                    />
                </TabsContent>

                <TabsContent value="contacts">
                    <EmployeeContactsPanel employeeId={employee.id} contacts={contacts} canManage={can.manage_contacts} />
                </TabsContent>

                <TabsContent value="shifts" className="space-y-3">
                    <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">Assigned shift roster overrides and schedules.</p>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/shifts?tab=change_requests">
                                <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                                Request Shift Change
                            </Link>
                        </Button>
                    </div>
                    <Card className="overflow-hidden">
                        {shifts.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No custom shift roster entries assigned.</p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5 font-semibold">Date</th>
                                        <th className="px-4 py-2.5 font-semibold">Shift</th>
                                        <th className="px-4 py-2.5 font-semibold">Timing</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {shifts.map((s) => (
                                        <tr key={s.id}>
                                            <td className="px-4 py-2.5 font-medium">{s.date}</td>
                                            <td className="px-4 py-2.5">{s.shift}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{s.timing}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </Card>
                </TabsContent>

                {can.manage_permissions && (
                    <TabsContent value="permissions" className="space-y-4">
                        {employee.customised_permissions && !employee.is_admin && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
                                <div className="flex items-center gap-2.5">
                                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                                    <span>
                                        Permissions have been customised for <strong>{employee.name}</strong> (overriding{' '}
                                        <strong>{employee.role_label}</strong> role defaults).
                                    </span>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={resetting}
                                    onClick={() => {
                                        setResetting(true);
                                        router.post(`/employees/${employee.id}/permissions/reset`, {}, {
                                            preserveScroll: true,
                                            onSuccess: () => toast.success(`Reset to ${employee.role_label} defaults.`),
                                            onFinish: () => setResetting(false),
                                        });
                                    }}
                                    className="bg-background"
                                >
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    {resetting ? 'Resetting...' : 'Reset Permissions'}
                                </Button>
                            </div>
                        )}

                        {employee.is_admin ? (
                            <div className="flex items-center gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                <span>Admin permissions cannot be changed. Administrators retain full unrestricted access.</span>
                            </div>
                        ) : (
                            <Card className="p-4">
                                <PermissionMatrixTable modules={permissionModules} savingPermId={savingPermId} onChangeScope={handleScopeChange} />
                            </Card>
                        )}
                    </TabsContent>
                )}
                <TabsContent value="tickets">
                    <Card className="p-4">
                        {tickets.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No tickets found for this employee.</p>
                        ) : (
                            <div className="divide-y text-xs">
                                {tickets.map((t) => (
                                    <div key={t.id} className="flex items-center justify-between py-2">
                                        <Link href={`/tickets/${t.id}`} className="font-medium text-primary hover:underline">
                                            #{t.ticket_number} — {t.subject}
                                        </Link>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="capitalize">{t.priority}</Badge>
                                            <Badge variant="secondary" className="capitalize">{t.status}</Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </TabsContent>
                <TabsContent value="appreciations">
                    <Card className="p-4">
                        {appreciations.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No appreciations recorded yet.</p>
                        ) : (
                            <div className="divide-y text-xs">
                                {appreciations.map((ap) => (
                                    <div key={ap.id} className="flex items-center justify-between py-2">
                                        <div>
                                            <div className="font-medium">{ap.award_title}</div>
                                            {ap.summary && <div className="text-muted-foreground">{ap.summary}</div>}
                                        </div>
                                        <span className="text-muted-foreground">{ap.award_date}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </TabsContent>
                <TabsContent value="immigration">
                    <div className="grid gap-4 md:grid-cols-2">
                        <Card className="p-4 space-y-3">
                            <div className="text-xs font-semibold">Passport Details ({passports.length})</div>
                            {can.edit_profile && (
                                <form
                                    className="flex flex-wrap gap-2"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        router.post(
                                            `/employees/${employee.id}/passports`,
                                            { passport_number: passportNumber, expiry_date: passportExpiry || null },
                                            {
                                                preserveScroll: true,
                                                onSuccess: () => {
                                                    toast.success('Passport added.');
                                                    setPassportNumber('');
                                                    setPassportExpiry('');
                                                },
                                            },
                                        );
                                    }}
                                >
                                    <Input required placeholder="Passport #" value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} className="h-8 flex-1 text-xs" />
                                    <Input type="date" value={passportExpiry} onChange={(e) => setPassportExpiry(e.target.value)} className="h-8 w-36 text-xs" />
                                    <Button type="submit" size="sm" className="h-8 text-xs">Add</Button>
                                </form>
                            )}
                            <div className="divide-y text-xs">
                                {passports.map((p) => (
                                    <div key={p.id} className="flex items-center justify-between py-2">
                                        <div>
                                            <div className="font-medium">{p.passport_number}</div>
                                            <div className="text-muted-foreground">Expiry: {p.expiry_date || '—'}</div>
                                        </div>
                                        {can.edit_profile && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive h-7 text-xs"
                                                onClick={() => router.delete(`/employees/${employee.id}/passports/${p.id}`, { preserveScroll: true })}
                                            >
                                                Delete
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </Card>
                        <Card className="p-4 space-y-3">
                            <div className="text-xs font-semibold">Visa Details ({visas.length})</div>
                            {can.edit_profile && (
                                <form
                                    className="flex flex-wrap gap-2"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        router.post(
                                            `/employees/${employee.id}/visas`,
                                            { visa_number: visaNumber, expiry_date: visaExpiry || null },
                                            {
                                                preserveScroll: true,
                                                onSuccess: () => {
                                                    toast.success('Visa added.');
                                                    setVisaNumber('');
                                                    setVisaExpiry('');
                                                },
                                            },
                                        );
                                    }}
                                >
                                    <Input required placeholder="Visa #" value={visaNumber} onChange={(e) => setVisaNumber(e.target.value)} className="h-8 flex-1 text-xs" />
                                    <Input type="date" value={visaExpiry} onChange={(e) => setVisaExpiry(e.target.value)} className="h-8 w-36 text-xs" />
                                    <Button type="submit" size="sm" className="h-8 text-xs">Add</Button>
                                </form>
                            )}
                            <div className="divide-y text-xs">
                                {visas.map((v) => (
                                    <div key={v.id} className="flex items-center justify-between py-2">
                                        <div>
                                            <div className="font-medium">{v.visa_number}</div>
                                            <div className="text-muted-foreground">Expiry: {v.expiry_date || '—'}</div>
                                        </div>
                                        {can.edit_profile && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive h-7 text-xs"
                                                onClick={() => router.delete(`/employees/${employee.id}/visas/${v.id}`, { preserveScroll: true })}
                                            >
                                                Delete
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </TabsContent>
                <TabsContent value="activity">
                    <Card className="p-4">
                        {activities.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No recent activity recorded for this employee.</p>
                        ) : (
                            <div className="space-y-3 text-xs">
                                {activities.map((act, idx) => (
                                    <div key={idx} className="flex items-start justify-between border-l-2 border-primary/40 pl-3">
                                        <div>
                                            <div className="font-medium">{act.title}</div>
                                            {act.meta && <div className="text-muted-foreground">{act.meta}</div>}
                                        </div>
                                        <span className="text-muted-foreground shrink-0">{act.date}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </TabsContent>
            </Tabs>
        </AppLayout>
    );
}
