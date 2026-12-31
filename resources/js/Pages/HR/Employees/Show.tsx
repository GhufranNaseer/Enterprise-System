import { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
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
    Plus,
    RotateCcw,
    ShieldAlert,
    Trash2,
    Upload,
    User as UserIcon,
    Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import {
    EmployeeLeaveQuotasPanel,
    type EmployeeQuotaItem,
} from '@/components/erp/EmployeeLeaveQuotasPanel';
import { PageHeader } from '@/components/erp/PageHeader';
import {
    PermissionMatrixTable,
    type PermissionModuleRow,
    type PermissionSlotItem,
    type ScopeValue,
} from '@/components/erp/PermissionMatrixTable';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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

interface Props {
    tab: string;
    employee: {
        id: number;
        user_id: number;
        employee_code: string;
        name: string;
        email: string;
        mobile: string;
        gender: string;
        status: string;
        image_url: string | null;
        initials: string;
        country: string;
        role: string;
        role_label: string;
        is_admin: boolean;
        customised_permissions: boolean;
        department: string;
        designation: string;
        reporting_manager: string;
        joining_date: string;
        date_of_birth: string;
        employment_type: string;
        marital_status: string;
        hourly_rate: string;
        extension_no: string;
        cnic_passport: string;
        father_husband_name: string;
        address: string;
        about_me: string;
        skills: string[];
    };
    directReports?: Array<{
        id: number;
        name: string;
        designation: string;
        status: string;
        image_url: string | null;
        initials: string;
    }>;
    documents: Array<{ id: number; name: string; filename: string; url: string | null; created_at: string | null }>;
    contacts: Array<{ id: number; name: string; relationship: string; mobile: string; email: string | null; address: string | null }>;
    quotas: EmployeeQuotaItem[];
    leaves: Array<{
        id: number;
        type: string;
        color: string;
        date: string;
        duration: string;
        reason: string;
        status: string;
        approver: string;
    }>;
    leaveStats?: { total: number; approved: number; pending: number; rejected: number };
    attendances?: Array<{
        id: number;
        date: string;
        clock_in: string;
        clock_out: string;
        shift: string;
        source: string;
        late: boolean;
        half_day: boolean;
    }>;
    attendanceStats?: { total: number; late: number; half_day: number };
    shifts: Array<{ id: number; date: string; shift: string; timing: string }>;
    permissionModules: PermissionModuleRow[];
    roles: Array<{ id: number; name: string; display_name: string | null }>;
    can: {
        edit_profile: boolean;
        change_role: boolean;
        manage_permissions: boolean;
        manage_documents: boolean;
        manage_contacts: boolean;
        view_leaves_quota: boolean;
        update_leaves_quota?: boolean;
    };
}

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
    permissionModules,
    roles,
    can,
}: Props) {
    const [activeTab, setActiveTab] = useState(tab || 'profile');
    const [savingPermId, setSavingPermId] = useState<number | null>(null);
    const [resetting, setResetting] = useState(false);

    const docForm = useForm<{ name: string; file: File | null }>({ name: '', file: null });
    const contactForm = useForm({
        name: '',
        relationship: '',
        mobile: '',
        email: '',
        address: '',
    });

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
            {
                permission_id: perm.id,
                scope: newScope,
            },
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Updated "${perm.display_name}" to ${newScope.toUpperCase()}.`),
                onError: () => toast.error('Failed to update permission.'),
                onFinish: () => setSavingPermId(null),
            },
        );
    };

    const handleResetPermissions = () => {
        setResetting(true);
        router.post(
            `/employees/${employee.id}/permissions/reset`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Permissions reset to ${employee.role_label} role defaults.`),
                onFinish: () => setResetting(false),
            },
        );
    };

    const handleRoleChange = (newRole: string) => {
        if (newRole === employee.role) return;
        router.patch(
            `/employees/${employee.id}/role`,
            { role: newRole },
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Role updated to ${newRole}.`),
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
                            <Select value={employee.role} onValueChange={handleRoleChange}>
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
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                                Back
                            </Link>
                        </Button>
                    </div>
                }
            />

            {/* Top Profile Summary Strip */}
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
                                <Badge variant={employee.status === 'active' ? 'success' : 'secondary'}>
                                    {employee.status}
                                </Badge>
                                <Badge variant="outline">{employee.role_label}</Badge>
                                {employee.customised_permissions && (
                                    <Badge variant="warning">Custom Permissions</Badge>
                                )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1">
                                    <Mail className="h-3.5 w-3.5" />
                                    {employee.email || '—'}
                                </span>
                                {employee.mobile && (
                                    <span className="inline-flex items-center gap-1">
                                        <Phone className="h-3.5 w-3.5" />
                                        {employee.mobile}
                                    </span>
                                )}
                                <span>Reporting To: <strong className="text-foreground">{employee.reporting_manager}</strong></span>
                                <span>Joined: <strong className="text-foreground">{employee.joining_date}</strong></span>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            {/* Full Horizontal Scrollable Tabs (matching Badarexpo Employee Profile) */}
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full min-w-0 space-y-4">
                <TabsList aria-label="Employee profile tabs" className="w-full justify-start">
                    <TabsTrigger value="profile">
                        <UserIcon className="mr-1.5 h-3.5 w-3.5" />
                        Profile
                    </TabsTrigger>
                    <TabsTrigger value="attendance">
                        <Clock className="mr-1.5 h-3.5 w-3.5" />
                        Attendance ({attendanceStats?.total ?? attendances.length})
                    </TabsTrigger>
                    <TabsTrigger value="leaves">
                        <Calendar className="mr-1.5 h-3.5 w-3.5" />
                        Leaves ({leaveStats?.total ?? leaves.length})
                    </TabsTrigger>
                    {can.view_leaves_quota && (
                        <TabsTrigger value="quotas">
                            Leaves Quota ({quotas.length})
                        </TabsTrigger>
                    )}
                    <TabsTrigger value="documents">
                        <FileText className="mr-1.5 h-3.5 w-3.5" />
                        Documents ({documents.length})
                    </TabsTrigger>
                    <TabsTrigger value="contacts">
                        Emergency Contacts ({contacts.length})
                    </TabsTrigger>
                    <TabsTrigger value="shifts">
                        <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                        Shift Roster
                    </TabsTrigger>
                    {can.manage_permissions && (
                        <TabsTrigger value="permissions">
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                            Permissions
                        </TabsTrigger>
                    )}
                </TabsList>

                {/* PROFILE TAB */}
                <TabsContent value="profile">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card className="divide-y divide-border">
                            <div className="px-4 py-2.5 bg-muted/40 text-xs font-semibold">Employment Information</div>
                            {[
                                ['Employee ID', employee.employee_code],
                                ['Department', employee.department],
                                ['Designation', employee.designation],
                                ['User Role', employee.role_label],
                                ['Reporting To', employee.reporting_manager],
                                ['Employment Type', employee.employment_type.replace('_', ' ')],
                                ['Joining Date', employee.joining_date],
                                ['Extension No', employee.extension_no],
                                ['Hourly Rate', employee.hourly_rate],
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
                                <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 text-xs font-semibold">
                                    <span className="inline-flex items-center gap-1.5">
                                        <Users className="h-3.5 w-3.5" />
                                        Direct Reports ({directReports.length})
                                    </span>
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
                    </div>
                </TabsContent>

                {/* ATTENDANCE TAB */}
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
                                    <thead className="border-b bg-muted/50 text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Date</th>
                                            <th className="px-4 py-2.5 font-semibold">Clock In</th>
                                            <th className="px-4 py-2.5 font-semibold">Clock Out</th>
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

                {/* LEAVES TAB */}
                <TabsContent value="leaves">
                    <Card className="overflow-hidden">
                        {leaves.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No leave history recorded.</p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5 font-semibold">Leave Type</th>
                                        <th className="px-4 py-2.5 font-semibold">Date</th>
                                        <th className="px-4 py-2.5 font-semibold">Duration</th>
                                        <th className="px-4 py-2.5 font-semibold">Reason</th>
                                        <th className="px-4 py-2.5 font-semibold">Approver</th>
                                        <th className="px-4 py-2.5 font-semibold">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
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
                                                <Badge
                                                    variant={
                                                        l.status === 'approved'
                                                            ? 'success'
                                                            : l.status === 'rejected'
                                                            ? 'danger'
                                                            : 'warning'
                                                    }
                                                >
                                                    {l.status}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </Card>
                </TabsContent>

                {/* LEAVES QUOTA TAB */}
                {can.view_leaves_quota && (
                    <TabsContent value="quotas">
                        <EmployeeLeaveQuotasPanel
                            employeeId={employee.id}
                            quotas={quotas}
                            canUpdate={Boolean(can.update_leaves_quota)}
                        />
                    </TabsContent>
                )}

                {/* DOCUMENTS TAB */}
                <TabsContent value="documents" className="space-y-4">
                    {can.manage_documents && (
                        <Card className="p-4">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    docForm.post(`/employees/${employee.id}/documents`, {
                                        forceFormData: true,
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            docForm.reset();
                                            toast.success('Document uploaded.');
                                        },
                                    });
                                }}
                                className="flex flex-wrap items-end gap-3"
                            >
                                <div className="space-y-1 flex-1 min-w-[200px]">
                                    <Label>Document Title</Label>
                                    <Input
                                        value={docForm.data.name}
                                        onChange={(e) => docForm.setData('name', e.target.value)}
                                        placeholder="e.g. CNIC Copy / Contract"
                                    />
                                </div>
                                <div className="space-y-1 flex-1 min-w-[200px]">
                                    <Label>File</Label>
                                    <Input
                                        type="file"
                                        onChange={(e) => docForm.setData('file', e.target.files?.[0] ?? null)}
                                    />
                                </div>
                                <Button type="submit" size="sm" disabled={docForm.processing || !docForm.data.file || !docForm.data.name}>
                                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                                    Upload
                                </Button>
                            </form>
                        </Card>
                    )}

                    <Card className="divide-y divide-border">
                        {documents.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No documents uploaded.</p>
                        ) : (
                            documents.map((d) => (
                                <div key={d.id} className="flex items-center justify-between px-4 py-3 text-xs">
                                    <div>
                                        <div className="font-medium text-foreground">{d.name}</div>
                                        <div className="text-[11px] text-muted-foreground">
                                            {d.filename} {d.created_at ? `· ${d.created_at}` : ''}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {d.url && (
                                            <a href={d.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                                Download
                                            </a>
                                        )}
                                        {can.manage_documents && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-destructive"
                                                onClick={() =>
                                                    router.delete(`/employees/${employee.id}/documents/${d.id}`, {
                                                        preserveScroll: true,
                                                    })
                                                }
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </Card>
                </TabsContent>

                {/* EMERGENCY CONTACTS TAB */}
                <TabsContent value="contacts" className="space-y-4">
                    {can.manage_contacts && (
                        <Card className="p-4">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    contactForm.post(`/employees/${employee.id}/contacts`, {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            contactForm.reset();
                                            toast.success('Emergency contact added.');
                                        },
                                    });
                                }}
                                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                            >
                                <div className="space-y-1">
                                    <Label>Name</Label>
                                    <Input
                                        value={contactForm.data.name}
                                        onChange={(e) => contactForm.setData('name', e.target.value)}
                                        placeholder="Contact name"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label>Relationship</Label>
                                    <Input
                                        value={contactForm.data.relationship}
                                        onChange={(e) => contactForm.setData('relationship', e.target.value)}
                                        placeholder="Father / Spouse"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label>Mobile</Label>
                                    <Input
                                        value={contactForm.data.mobile}
                                        onChange={(e) => contactForm.setData('mobile', e.target.value)}
                                        placeholder="03001234567"
                                    />
                                </div>
                                <Button type="submit" size="sm" disabled={contactForm.processing}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Contact
                                </Button>
                            </form>
                        </Card>
                    )}

                    <Card className="divide-y divide-border">
                        {contacts.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No emergency contacts added.</p>
                        ) : (
                            contacts.map((c) => (
                                <div key={c.id} className="flex items-center justify-between px-4 py-3 text-xs">
                                    <div>
                                        <div className="font-medium text-foreground">
                                            {c.name} <span className="text-muted-foreground">({c.relationship})</span>
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">{c.mobile}</div>
                                    </div>
                                    {can.manage_contacts && (
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive"
                                            onClick={() =>
                                                router.delete(`/employees/${employee.id}/contacts/${c.id}`, {
                                                    preserveScroll: true,
                                                })
                                            }
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                </div>
                            ))
                        )}
                    </Card>
                </TabsContent>

                {/* SHIFT ROSTER TAB */}
                <TabsContent value="shifts">
                    <Card className="overflow-hidden">
                        {shifts.length === 0 ? (
                            <p className="p-6 text-center text-xs text-muted-foreground">No custom shift roster entries assigned.</p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5 font-semibold">Date</th>
                                        <th className="px-4 py-2.5 font-semibold">Shift</th>
                                        <th className="px-4 py-2.5 font-semibold">Timing</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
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

                {/* PERMISSIONS TAB (Exact Badarexpo Parity) */}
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
                                    onClick={handleResetPermissions}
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
                                <PermissionMatrixTable
                                    modules={permissionModules}
                                    savingPermId={savingPermId}
                                    onChangeScope={handleScopeChange}
                                />
                            </Card>
                        )}
                    </TabsContent>
                )}
            </Tabs>
        </AppLayout>
    );
}
