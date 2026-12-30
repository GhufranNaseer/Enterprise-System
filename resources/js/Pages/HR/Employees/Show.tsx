import { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    CalendarClock,
    Clock,
    FileText,
    Mail,
    Phone,
    ShieldCheck,
    Trash2,
    UploadCloud,
    User,
    Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { EmptyState } from '@/components/erp/EmptyState';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

interface EmployeeDetail {
    id: number;
    user_id: number;
    employee_code: string;
    name: string;
    email: string;
    mobile: string;
    country_phonecode: number | null;
    country: string;
    gender: string;
    locale: string;
    image_url: string | null;
    initials: string;
    status: string;
    role: string;
    login_allowed: boolean;
    email_notifications: boolean;
    department: string;
    designation: string;
    reporting_manager: string | null;
    reporting_manager_image_url: string | null;
    reporting_manager_initials: string;
    joining_date: string;
    date_of_birth: string;
    employment_type: string;
    marital_status: string;
    hourly_rate: string;
    slack_username: string;
    skills: string[];
    extension_no: string;
    cnic_passport: string;
    father_husband_name: string;
    address: string;
    about_me: string;
}

interface QuotaRow {
    quota_id: number | null;
    leave_type_id: number;
    name: string;
    color: string;
    paid: boolean;
    monthly_limit: number;
    show_counter_on_create: boolean;
    allocated: number | null;
    used: number | null;
    remaining: number | null;
}

interface Props {
    activeTab: string;
    employee: EmployeeDetail;
    directReports: Array<{ id: number; name: string; designation: string; status: string; image_url: string | null; initials: string }>;
    quotas: QuotaRow[];
    leaves: Array<{ id: number; type: string; color: string; date: string; duration: string; status: string; reason: string; approver: string }>;
    leaveStats: { total: number; approved: number; pending: number; rejected: number };
    attendances: Array<{ id: number; date: string; clock_in: string; clock_out: string; shift: string; source: string; late: boolean; half_day: boolean }>;
    attendanceStats: { total: number; late: number; half_day: number };
    shiftSchedules: Array<{ id: number; date: string; shift_name: string; short_code: string; color: string; window: string }>;
    documents: Array<{ id: number; name: string; filename: string; url: string | null; created_at: string | null }>;
    contacts: Array<{ id: number; name: string; relationship: string | null; mobile: string | null; email: string | null; address: string | null }>;
    permissions: string[];
    roles: Array<{ id: number; name: string }>;
}

const TABS = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'leaves', label: 'Leaves', icon: Calendar },
    { id: 'quota', label: 'Leave Quota', icon: Calendar },
    { id: 'attendance', label: 'Attendance', icon: Clock },
    { id: 'shifts', label: 'Shifts', icon: CalendarClock },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'contacts', label: 'Emergency Contacts', icon: Users },
    { id: 'permissions', label: 'Permissions', icon: ShieldCheck },
];

export default function EmployeeShow({
    activeTab,
    employee,
    directReports,
    quotas,
    leaves,
    leaveStats,
    attendances,
    attendanceStats,
    shiftSchedules,
    documents,
    contacts,
    permissions,
    roles,
}: Props) {
    const [tab, setTab] = useState(TABS.some((t) => t.id === activeTab) ? activeTab : 'profile');
    const [editingQuotaId, setEditingQuotaId] = useState<number | null>(null);
    const [quotaDraft, setQuotaDraft] = useState('');

    const docForm = useForm({ name: '', file: null as File | null });
    const contactForm = useForm({ name: '', relationship: '', mobile: '', email: '', address: '' });

    const changeTab = (next: string) => {
        setTab(next);
        window.history.replaceState({}, '', `/employees/${employee.id}?tab=${next}`);
    };

    const visibleQuotas = quotas.filter((q) => q.show_counter_on_create);

    return (
        <AppLayout>
            <Head title={`${employee.name} — Employee`} />

            <div className="space-y-4">
                {/* Back Link */}
                <Button variant="ghost" size="sm" asChild className="-ml-2">
                    <Link href="/employees">
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
                    </Link>
                </Button>

                {/* Hero Profile Header (Mobile-first) */}
                <Card className="p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                            <Avatar className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 border-border">
                                {employee.image_url && <AvatarImage src={employee.image_url} alt={employee.name} />}
                                <AvatarFallback className="text-lg font-semibold">{employee.initials}</AvatarFallback>
                            </Avatar>

                            <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-lg font-semibold tracking-tight text-foreground truncate">
                                        {employee.name}
                                    </h1>
                                    <Badge variant={employee.status === 'active' ? 'success' : 'secondary'}>
                                        {employee.status}
                                    </Badge>
                                    <Badge variant="outline" className="capitalize">{employee.role}</Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {employee.designation} · {employee.department} · <span className="font-mono">{employee.employee_code}</span>
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-0.5">
                                    {employee.email && (
                                        <span className="inline-flex items-center gap-1">
                                            <Mail className="h-3 w-3" /> {employee.email}
                                        </span>
                                    )}
                                    {employee.mobile && (
                                        <span className="inline-flex items-center gap-1">
                                            <Phone className="h-3 w-3" /> +{employee.country_phonecode ?? ''} {employee.mobile}
                                        </span>
                                    )}
                                    {employee.extension_no && (
                                        <span className="font-mono">Ext: {employee.extension_no}</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/leaves">Apply Leave</Link>
                            </Button>
                        </div>
                    </div>
                </Card>

                {/* Scrollable Mobile-Friendly Tab Bar */}
                <div className="overflow-x-auto pb-1 -mx-3 px-3 sm:mx-0 sm:px-0">
                    <div className="inline-flex items-center gap-1 rounded-md border border-border bg-muted p-1 min-w-max">
                        {TABS.map((t) => {
                            const Icon = t.icon;
                            const active = tab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => changeTab(t.id)}
                                    className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                                        active
                                            ? 'bg-card text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* TAB 1: PROFILE */}
                {tab === 'profile' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2 space-y-4">
                            <Card>
                                <CardHeader><CardTitle>Personal & Employment Details</CardTitle></CardHeader>
                                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                                    {[
                                        ['Employee ID', employee.employee_code],
                                        ['Joining Date', employee.joining_date],
                                        ['Date of Birth', employee.date_of_birth],
                                        ['CNIC / Passport', employee.cnic_passport || '—'],
                                        ["Father's / Husband's Name", employee.father_husband_name || '—'],
                                        ['Gender', employee.gender],
                                        ['Marital Status', employee.marital_status === 'unmarried' ? 'Single' : employee.marital_status],
                                        ['Employment Type', employee.employment_type ? employee.employment_type.replace('_', ' ') : '—'],
                                        ['Country', employee.country],
                                        ['Language', employee.locale.toUpperCase()],
                                        ['Hourly Rate', employee.hourly_rate ? `Rs ${employee.hourly_rate}` : '—'],
                                        ['Slack ID', employee.slack_username ? `@${employee.slack_username}` : '—'],
                                        ['Login Allowed', employee.login_allowed ? 'Yes' : 'No'],
                                        ['Email Notifications', employee.email_notifications ? 'Yes' : 'No'],
                                    ].map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-3 border-b border-border/60 pb-2">
                                            <span className="text-muted-foreground">{k}</span>
                                            <span className="font-medium text-right capitalize">{v}</span>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>

                            {(employee.address || employee.about_me || employee.skills.length > 0) && (
                                <Card>
                                    <CardHeader><CardTitle>Additional Information</CardTitle></CardHeader>
                                    <CardContent className="space-y-3 text-xs">
                                        {employee.address && (
                                            <div>
                                                <span className="text-muted-foreground block mb-1">Address</span>
                                                <p className="text-foreground">{employee.address}</p>
                                            </div>
                                        )}
                                        {employee.about_me && (
                                            <div>
                                                <span className="text-muted-foreground block mb-1">About</span>
                                                <p className="text-foreground">{employee.about_me}</p>
                                            </div>
                                        )}
                                        {employee.skills.length > 0 && (
                                            <div>
                                                <span className="text-muted-foreground block mb-1">Skills</span>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {employee.skills.map((s) => (
                                                        <Badge key={s} variant="secondary">{s}</Badge>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            )}
                        </div>

                        <div className="space-y-4">
                            <Card>
                                <CardHeader><CardTitle>Reporting To</CardTitle></CardHeader>
                                <CardContent>
                                    {employee.reporting_manager ? (
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-9 w-9">
                                                {employee.reporting_manager_image_url && (
                                                    <AvatarImage src={employee.reporting_manager_image_url} alt={employee.reporting_manager} />
                                                )}
                                                <AvatarFallback>{employee.reporting_manager_initials}</AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <div className="text-xs font-semibold">{employee.reporting_manager}</div>
                                                <div className="text-[11px] text-muted-foreground">Reporting Manager</div>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground">No reporting manager assigned.</p>
                                    )}
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader><CardTitle>Direct Reports ({directReports.length})</CardTitle></CardHeader>
                                <CardContent className="space-y-2.5">
                                    {directReports.length === 0 ? (
                                        <p className="text-xs text-muted-foreground">No direct reports.</p>
                                    ) : (
                                        directReports.slice(0, 8).map((dr) => (
                                            <Link
                                                key={dr.id}
                                                href={`/employees/${dr.id}`}
                                                className="flex items-center gap-2.5 rounded-md p-1.5 hover:bg-muted/50 transition-colors"
                                            >
                                                <Avatar className="h-7 w-7">
                                                    {dr.image_url && <AvatarImage src={dr.image_url} alt={dr.name} />}
                                                    <AvatarFallback className="text-[10px]">{dr.initials}</AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-medium truncate">{dr.name}</div>
                                                    <div className="text-[11px] text-muted-foreground truncate">{dr.designation}</div>
                                                </div>
                                            </Link>
                                        ))
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

                {/* TAB 2: LEAVES */}
                {tab === 'leaves' && (
                    <div className="space-y-4">
                        <KpiStrip
                            metrics={[
                                { label: 'Total Leaves', value: String(leaveStats.total), tone: 'neutral' },
                                { label: 'Approved', value: String(leaveStats.approved), tone: 'success' },
                                { label: 'Pending', value: String(leaveStats.pending), tone: 'warning' },
                                { label: 'Rejected', value: String(leaveStats.rejected), tone: 'danger' },
                            ]}
                        />

                        {leaves.length === 0 ? (
                            <EmptyState title="No leaves recorded" description="This employee has no leave history yet." />
                        ) : (
                            <Card className="overflow-hidden">
                                <div className="hidden md:block overflow-x-auto">
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                                <th className="px-4 py-2.5">Date</th>
                                                <th className="px-4 py-2.5">Type</th>
                                                <th className="px-4 py-2.5">Duration</th>
                                                <th className="px-4 py-2.5">Reason</th>
                                                <th className="px-4 py-2.5">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {leaves.map((l) => (
                                                <tr key={l.id} className="hover:bg-muted/30">
                                                    <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">{l.date}</td>
                                                    <td className="px-4 py-2.5">
                                                        <span className="inline-flex items-center gap-1.5 font-medium">
                                                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                                                            {l.type}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2.5 capitalize text-muted-foreground">{l.duration}</td>
                                                    <td className="px-4 py-2.5 text-muted-foreground max-w-xs truncate">{l.reason || '—'}</td>
                                                    <td className="px-4 py-2.5">
                                                        <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'} className="capitalize">
                                                            {l.status}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="md:hidden divide-y divide-border">
                                    {leaves.map((l) => (
                                        <div key={l.id} className="p-3.5 space-y-1">
                                            <div className="flex justify-between items-center gap-2">
                                                <span className="text-xs font-semibold">{l.type}</span>
                                                <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'} className="capitalize">{l.status}</Badge>
                                            </div>
                                            <div className="text-[11px] text-muted-foreground">{l.date} · {l.duration}</div>
                                            {l.reason && <p className="text-[11px] text-muted-foreground">{l.reason}</p>}
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>
                )}

                {/* TAB 3: LEAVE QUOTA */}
                {tab === 'quota' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {visibleQuotas.map((q) => {
                            const pct = q.allocated && q.used !== null ? Math.min(100, Math.round((q.used / q.allocated) * 100)) : 0;
                            const isEditing = q.quota_id !== null && editingQuotaId === q.quota_id;

                            return (
                                <Card key={q.leave_type_id} className="p-4 space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: q.color }} />
                                            <span className="text-xs font-semibold truncate">{q.name}</span>
                                        </div>
                                        <Badge variant={q.paid ? 'success' : 'secondary'}>{q.paid ? 'Paid' : 'Unpaid'}</Badge>
                                    </div>

                                    <div className="flex items-baseline justify-between">
                                        <span className="text-2xl font-bold tabular-nums">{q.remaining}</span>
                                        <span className="text-xs text-muted-foreground">
                                            {q.used} / {q.allocated} used
                                        </span>
                                    </div>

                                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: q.color }} />
                                    </div>

                                    {q.quota_id !== null && (
                                        isEditing ? (
                                            <div className="flex items-center gap-1.5 pt-1">
                                                <Input
                                                    inputMode="decimal"
                                                    className="h-7 text-xs"
                                                    value={quotaDraft}
                                                    onChange={(e) => setQuotaDraft(e.target.value.replace(/[^0-9.]/g, ''))}
                                                />
                                                <Button
                                                    size="sm"
                                                    onClick={() => {
                                                        router.put(
                                                            `/employees/${employee.id}/quotas/${q.quota_id}`,
                                                            { allocated_days: Number(quotaDraft) },
                                                            {
                                                                preserveScroll: true,
                                                                onSuccess: () => {
                                                                    setEditingQuotaId(null);
                                                                    toast.success('Quota updated.');
                                                                },
                                                            },
                                                        );
                                                    }}
                                                >
                                                    Save
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="w-full"
                                                onClick={() => {
                                                    setEditingQuotaId(q.quota_id);
                                                    setQuotaDraft(String(q.allocated ?? 0));
                                                }}
                                            >
                                                Adjust Allocation
                                            </Button>
                                        )
                                    )}
                                </Card>
                            );
                        })}
                    </div>
                )}

                {/* TAB 4: ATTENDANCE */}
                {tab === 'attendance' && (
                    <div className="space-y-4">
                        <KpiStrip
                            metrics={[
                                { label: 'Total Logs', value: String(attendanceStats.total), tone: 'neutral' },
                                { label: 'Late Marks', value: String(attendanceStats.late), tone: 'warning' },
                                { label: 'Half Days', value: String(attendanceStats.half_day), tone: 'danger' },
                                { label: 'On Time', value: String(Math.max(0, attendanceStats.total - attendanceStats.late - attendanceStats.half_day)), tone: 'success' },
                            ]}
                        />
                        {attendances.length === 0 ? (
                            <EmptyState title="No attendance records" description="No check-in logs recorded for this employee." />
                        ) : (
                            <Card className="overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                                <th className="px-4 py-2.5">Date</th>
                                                <th className="px-4 py-2.5">Shift</th>
                                                <th className="px-4 py-2.5">In</th>
                                                <th className="px-4 py-2.5">Out</th>
                                                <th className="px-4 py-2.5">Flags</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {attendances.map((a) => (
                                                <tr key={a.id} className="hover:bg-muted/30">
                                                    <td className="px-4 py-2.5 tabular-nums">{a.date}</td>
                                                    <td className="px-4 py-2.5 text-muted-foreground">{a.shift}</td>
                                                    <td className="px-4 py-2.5 font-mono text-[11px]">{a.clock_in}</td>
                                                    <td className="px-4 py-2.5 font-mono text-[11px]">{a.clock_out}</td>
                                                    <td className="px-4 py-2.5 space-x-1">
                                                        {!a.late && !a.half_day && <Badge variant="success">On Time</Badge>}
                                                        {a.late && <Badge variant="warning">Late</Badge>}
                                                        {a.half_day && <Badge variant="danger">Half Day</Badge>}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        )}
                    </div>
                )}

                {/* TAB 5: SHIFTS */}
                {tab === 'shifts' && (
                    shiftSchedules.length === 0 ? (
                        <EmptyState title="No custom shift schedule" description="Employee follows the default company shift." />
                    ) : (
                        <Card className="divide-y divide-border">
                            {shiftSchedules.map((s) => (
                                <div key={s.id} className="flex items-center justify-between px-4 py-3 text-xs">
                                    <div className="flex items-center gap-2.5">
                                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                                        <div>
                                            <div className="font-medium">{s.shift_name}</div>
                                            <div className="text-[11px] text-muted-foreground">{s.window}</div>
                                        </div>
                                    </div>
                                    <span className="tabular-nums text-muted-foreground">{s.date}</span>
                                </div>
                            ))}
                        </Card>
                    )
                )}

                {/* TAB 6: DOCUMENTS */}
                {tab === 'documents' && (
                    <div className="space-y-4">
                        <Card className="p-4">
                            <form
                                className="flex flex-col sm:flex-row gap-2.5"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    docForm.post(`/employees/${employee.id}/documents`, {
                                        forceFormData: true,
                                        onSuccess: () => {
                                            docForm.reset();
                                            toast.success('Document uploaded.');
                                        },
                                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Upload failed.'),
                                    });
                                }}
                            >
                                <Input
                                    placeholder="Document title (e.g. CNIC Copy, Contract)"
                                    value={docForm.data.name}
                                    onChange={(e) => docForm.setData('name', e.target.value)}
                                />
                                <Input
                                    type="file"
                                    onChange={(e) => docForm.setData('file', e.target.files?.[0] ?? null)}
                                />
                                <Button type="submit" disabled={docForm.processing}>
                                    <UploadCloud /> Upload
                                </Button>
                            </form>
                        </Card>

                        {documents.length === 0 ? (
                            <EmptyState title="No documents uploaded" description="Upload employee contracts, ID copies, or certificates above." />
                        ) : (
                            <Card className="divide-y divide-border">
                                {documents.map((doc) => (
                                    <div key={doc.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="font-medium truncate">{doc.name}</div>
                                                <div className="text-[11px] text-muted-foreground truncate">
                                                    {doc.filename}{doc.created_at ? ` · ${doc.created_at}` : ''}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {doc.url && (
                                                <Button variant="outline" size="sm" asChild>
                                                    <a href={doc.url} target="_blank" rel="noreferrer">View</a>
                                                </Button>
                                            )}
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-destructive"
                                                onClick={() => router.delete(`/employees/${employee.id}/documents/${doc.id}`, {
                                                    onSuccess: () => toast.success('Document removed.'),
                                                })}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </Card>
                        )}
                    </div>
                )}

                {/* TAB 7: EMERGENCY CONTACTS */}
                {tab === 'contacts' && (
                    <div className="space-y-4">
                        <Card className="p-4">
                            <form
                                className="space-y-2.5"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    contactForm.post(`/employees/${employee.id}/contacts`, {
                                        onSuccess: () => {
                                            contactForm.reset();
                                            toast.success('Emergency contact added.');
                                        },
                                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to add contact.'),
                                    });
                                }}
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                    <Input placeholder="Full Name *" value={contactForm.data.name} onChange={(e) => contactForm.setData('name', e.target.value)} />
                                    <Input placeholder="Relationship *" value={contactForm.data.relationship} onChange={(e) => contactForm.setData('relationship', e.target.value)} />
                                    <Input inputMode="numeric" placeholder="Mobile *" value={contactForm.data.mobile} onChange={(e) => contactForm.setData('mobile', e.target.value.replace(/\D/g, ''))} />
                                    <Input type="email" placeholder="Email" value={contactForm.data.email} onChange={(e) => contactForm.setData('email', e.target.value)} />
                                </div>
                                <Button type="submit" size="sm" disabled={contactForm.processing}>Add Contact</Button>
                            </form>
                        </Card>

                        {contacts.length === 0 ? (
                            <EmptyState title="No emergency contacts" description="Add a trusted emergency contact above." />
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {contacts.map((c) => (
                                    <Card key={c.id} className="p-4 flex items-start justify-between gap-2">
                                        <div className="space-y-1 text-xs">
                                            <div className="font-semibold">{c.name}</div>
                                            <Badge variant="outline">{c.relationship}</Badge>
                                            <div className="text-muted-foreground">{c.mobile}</div>
                                            {c.email && <div className="text-muted-foreground">{c.email}</div>}
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive"
                                            onClick={() => router.delete(`/employees/${employee.id}/contacts/${c.id}`, {
                                                onSuccess: () => toast.success('Contact removed.'),
                                            })}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 8: PERMISSIONS */}
                {tab === 'permissions' && (
                    <Card className="p-4 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                            <div>
                                <h3 className="text-sm font-semibold">Assigned Role</h3>
                                <p className="text-xs text-muted-foreground">Change role at runtime with immediate permission sync.</p>
                            </div>
                            <Select
                                value={employee.role}
                                onValueChange={(newRole) => {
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
                                <SelectTrigger className="w-48 capitalize"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {roles.map((r) => (
                                        <SelectItem key={r.id} value={r.name} className="capitalize">{r.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {permissions.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No permissions assigned to this role.</p>
                            ) : (
                                permissions.map((p) => (
                                    <Badge key={p} variant="secondary" className="font-mono text-[10px]">
                                        {p}
                                    </Badge>
                                ))
                            )}
                        </div>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
