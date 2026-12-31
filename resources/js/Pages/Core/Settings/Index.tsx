import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    EyeOff,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Settings as SettingsIcon,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { PageHeader } from '@/components/erp/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { AppLayout } from '@/Layouts/AppLayout';

interface LeaveTypeItem {
    id: number;
    name: string;
    badge_code: string;
    color: string;
    annual_quota: number;
    no_of_leaves: number;
    monthly_limit: number;
    paid: boolean;
    show_in_report_grid: boolean;
    show_in_report_csv: boolean;
    show_counter_on_create: boolean;
    effective_after: number | null;
    effective_type: 'days' | 'months';
    unused_leave: 'carry forward' | 'lapse' | 'paid';
    encashed: boolean;
    allowed_probation: boolean;
    allowed_notice: boolean;
    gender: string[];
    marital_status: string[];
    department: string[];
    designation: string[];
    role: string[];
    custom_overrides_count: number;
}

interface OptionItem {
    id: number;
    name: string;
    display_name?: string | null;
}

interface Props {
    tab: 'attendance' | 'leaves' | 'leave_types';
    attendanceSetting: {
        office_start_time: string;
        office_end_time: string;
        halfday_mark_time: string | null;
        late_mark_duration: number;
        clockin_in_day: number;
        employee_clock_in_out: boolean;
        show_clock_in_button: boolean;
        default_shift_id: number | null;
        office_open_days: number[];
    };
    leaveSetting: {
        leaves_start_from: 'joining_date' | 'year_start';
        year_starts_from: number;
        manager_permission: 'pre-approve' | 'approved' | 'cannot-approve';
    };
    leaveTypes: LeaveTypeItem[];
    shifts: Array<{ id: number; name: string; office_start_time: string; office_end_time: string }>;
    departments: OptionItem[];
    designations: OptionItem[];
    roles: OptionItem[];
    can?: {
        manage_attendance: boolean;
        manage_leaves: boolean;
    };
}

const DAYS = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' },
];

const MONTHS = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
];

const GENDERS = [
    { id: 'male', label: 'Male' },
    { id: 'female', label: 'Female' },
    { id: 'others', label: 'Others' },
];

const MARITAL_STATUSES = [
    { id: 'married', label: 'Married' },
    { id: 'unmarried', label: 'Unmarried / Single' },
];

export default function SettingsIndex({
    tab,
    attendanceSetting,
    leaveSetting,
    leaveTypes,
    shifts,
    departments = [],
    designations = [],
    roles = [],
    can,
}: Props) {
    const canManageAttendance = can?.manage_attendance ?? true;
    const canManageLeaves = can?.manage_leaves ?? true;

    const [activeTab, setActiveTab] = useState<'attendance' | 'leaves' | 'leave_types'>(tab);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);
    const [modalTab, setModalTab] = useState<'general' | 'entitlement' | 'applicability'>('general');
    const [expandedTypeId, setExpandedTypeId] = useState<number | null>(null);
    const [deptSearch, setDeptSearch] = useState('');
    const [desigSearch, setDesigSearch] = useState('');
    const [syncingQuotas, setSyncingQuotas] = useState(false);

    const allDeptIds = useMemo(() => departments.map((d) => String(d.id)), [departments]);
    const allDesigIds = useMemo(() => designations.map((d) => String(d.id)), [designations]);
    const allRoleIds = useMemo(() => roles.map((r) => String(r.id)), [roles]);

    const deptMap = useMemo(() => new Map(departments.map((d) => [String(d.id), d.name])), [departments]);
    const desigMap = useMemo(() => new Map(designations.map((d) => [String(d.id), d.name])), [designations]);
    const roleMap = useMemo(
        () => new Map(roles.map((r) => [String(r.id), r.display_name || r.name])),
        [roles],
    );

    const attForm = useForm({
        ...attendanceSetting,
        halfday_mark_time: attendanceSetting.halfday_mark_time ?? '',
        default_shift_id: attendanceSetting.default_shift_id ? String(attendanceSetting.default_shift_id) : 'none',
    });

    const leaveForm = useForm({
        ...leaveSetting,
    });

    const ltForm = useForm({
        name: '',
        badge_code: '',
        color: '#0F29C0',
        annual_quota: 8,
        monthly_limit: 0,
        paid: true,
        show_in_report_grid: true,
        show_in_report_csv: true,
        show_counter_on_create: true,
        effective_after: '' as string | number,
        effective_type: 'days' as 'days' | 'months',
        unused_leave: 'carry forward' as 'carry forward' | 'lapse' | 'paid',
        encashed: false,
        allowed_probation: true,
        allowed_notice: true,
        gender: ['male', 'female', 'others'] as string[],
        marital_status: ['married', 'unmarried'] as string[],
        department: allDeptIds,
        designation: allDesigIds,
        role: allRoleIds,
        quota_sync_mode: 'preserve_custom' as 'preserve_custom' | 'overwrite_all' | 'none',
    });

    const openCreateDrawer = () => {
        setEditingType(null);
        setModalTab('general');
        setDeptSearch('');
        setDesigSearch('');
        ltForm.setData({
            name: '',
            badge_code: '',
            color: '#0F29C0',
            annual_quota: 8,
            monthly_limit: 0,
            paid: true,
            show_in_report_grid: true,
            show_in_report_csv: true,
            show_counter_on_create: true,
            effective_after: '',
            effective_type: 'days',
            unused_leave: 'carry forward',
            encashed: false,
            allowed_probation: true,
            allowed_notice: true,
            gender: ['male', 'female', 'others'],
            marital_status: ['married', 'unmarried'],
            department: allDeptIds,
            designation: allDesigIds,
            role: allRoleIds,
            quota_sync_mode: 'preserve_custom',
        });
        ltForm.clearErrors();
        setDrawerOpen(true);
    };

    const openEditDrawer = (lt: LeaveTypeItem) => {
        setEditingType(lt);
        setModalTab('general');
        setDeptSearch('');
        setDesigSearch('');
        ltForm.setData({
            name: lt.name,
            badge_code: lt.badge_code ?? '',
            color: lt.color || '#0F29C0',
            annual_quota: lt.annual_quota,
            monthly_limit: lt.monthly_limit,
            paid: lt.paid,
            show_in_report_grid: lt.show_in_report_grid,
            show_in_report_csv: lt.show_in_report_csv,
            show_counter_on_create: lt.show_counter_on_create,
            effective_after: lt.effective_after !== null ? lt.effective_after : '',
            effective_type: lt.effective_type || 'days',
            unused_leave: lt.unused_leave || 'carry forward',
            encashed: lt.encashed,
            allowed_probation: lt.allowed_probation,
            allowed_notice: lt.allowed_notice,
            gender: lt.gender.length > 0 ? lt.gender : ['male', 'female', 'others'],
            marital_status: lt.marital_status.length > 0 ? lt.marital_status : ['married', 'unmarried'],
            department: lt.department.length > 0 ? lt.department : allDeptIds,
            designation: lt.designation.length > 0 ? lt.designation : allDesigIds,
            role: lt.role.length > 0 ? lt.role : allRoleIds,
            quota_sync_mode: 'preserve_custom',
        });
        ltForm.clearErrors();
        setDrawerOpen(true);
    };

    const switchTab = (next: string) => {
        const valid = next as 'attendance' | 'leaves' | 'leave_types';
        setActiveTab(valid);
        router.get('/settings', { tab: valid }, { preserveState: true, replace: true });
    };

    const toggleOpenDay = (day: number) => {
        const exists = attForm.data.office_open_days.includes(day);
        attForm.setData(
            'office_open_days',
            exists
                ? attForm.data.office_open_days.filter((d) => d !== day)
                : [...attForm.data.office_open_days, day],
        );
    };

    const toggleArrayItem = (
        field: 'gender' | 'marital_status' | 'department' | 'designation' | 'role',
        value: string,
    ) => {
        const current = ltForm.data[field];
        const exists = current.includes(value);
        ltForm.setData(
            field,
            exists ? current.filter((v) => v !== value) : [...current, value],
        );
    };

    const submitAttendance = (e: React.FormEvent) => {
        e.preventDefault();
        attForm.transform((data) => ({
            ...data,
            default_shift_id: data.default_shift_id === 'none' ? null : Number(data.default_shift_id),
        }));
        attForm.post('/settings/attendance', {
            preserveScroll: true,
            onSuccess: () => toast.success('Attendance settings saved.'),
        });
    };

    const submitLeaves = (e: React.FormEvent) => {
        e.preventDefault();
        leaveForm.post('/settings/leaves', {
            preserveScroll: true,
            onSuccess: () => toast.success('Leave general settings saved.'),
        });
    };

    const submitLeaveType = (e: React.FormEvent) => {
        e.preventDefault();
        ltForm.transform((data) => ({
            ...data,
            effective_after:
                data.effective_after === '' || data.effective_after === null
                    ? null
                    : Number(data.effective_after),
        }));

        if (editingType) {
            ltForm.put(`/settings/leave-types/${editingType.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success(`Leave type "${ltForm.data.name}" updated.`);
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update leave type.'),
            });
        } else {
            ltForm.post('/settings/leave-types', {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Leave type created and assigned to employees.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create leave type.'),
            });
        }
    };

    const handleDeleteLeaveType = (lt: LeaveTypeItem) => {
        if (!window.confirm(`Delete leave type "${lt.name}"? This will also remove its quota entries.`)) {
            return;
        }
        router.delete(`/settings/leave-types/${lt.id}`, {
            preserveScroll: true,
            onSuccess: () => toast.success(`Deleted "${lt.name}".`),
        });
    };

    const handleSyncAllQuotas = (mode: 'preserve_custom' | 'overwrite_all') => {
        const msg =
            mode === 'overwrite_all'
                ? 'Overwrite ALL individual employee leave quotas to match the configured global Leave Type numbers?'
                : 'Sync missing employee leave quotas while keeping individual custom quota overrides intact?';
        if (!window.confirm(msg)) {
            return;
        }
        setSyncingQuotas(true);
        router.post(
            '/settings/leave-types/sync-quotas',
            { mode },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Employee leave quotas synced.'),
                onError: () => toast.error('Failed to sync leave quotas.'),
                onFinish: () => setSyncingQuotas(false),
            },
        );
    };

    const filteredDepts = useMemo(() => {
        const q = deptSearch.trim().toLowerCase();
        return q ? departments.filter((d) => d.name.toLowerCase().includes(q)) : departments;
    }, [departments, deptSearch]);

    const filteredDesignations = useMemo(() => {
        const q = desigSearch.trim().toLowerCase();
        return q ? designations.filter((d) => d.name.toLowerCase().includes(q)) : designations;
    }, [designations, desigSearch]);

    return (
        <AppLayout>
            <Head title="System Settings" />
            <div className="space-y-5 p-6">
                <PageHeader
                    title="System Settings"
                    description="Centralized configuration for Leave Types & Quotas, Leave Cycle Rules, and Attendance"
                    breadcrumbs={[{ label: 'System' }, { label: 'Settings' }]}
                />

                <Tabs value={activeTab} onValueChange={switchTab} className="space-y-5">
                    <TabsList aria-label="System settings categories" className="w-fit max-w-full">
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
                        {canManageAttendance && (
                            <TabsTrigger value="attendance">
                                <Clock className="h-3.5 w-3.5" />
                                Attendance Settings
                            </TabsTrigger>
                        )}
                    </TabsList>

                    {/* 1. LEAVE TYPES & GLOBAL QUOTA SETTINGS */}
                    {canManageLeaves && (
                        <TabsContent value="leave_types" className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-xs text-muted-foreground">
                                    Configure company-wide annual leave quotas, monthly limits, entitlement tenure, and department/designation/role applicability.
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="outline" size="sm" disabled={syncingQuotas}>
                                                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncingQuotas ? 'animate-spin' : ''}`} />
                                                Sync All Employee Quotas
                                                <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-72">
                                            <DropdownMenuItem onClick={() => handleSyncAllQuotas('preserve_custom')}>
                                                <div className="space-y-0.5">
                                                    <div className="text-xs font-medium">Sync Missing (Keep Custom Quotas)</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        Backfills missing quotas without overwriting custom employee overrides.
                                                    </div>
                                                </div>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => handleSyncAllQuotas('overwrite_all')}>
                                                <div className="space-y-0.5">
                                                    <div className="text-xs font-medium text-destructive">Overwrite All Employee Quotas</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        Resets every employee&apos;s quota to match the global Leave Type numbers.
                                                    </div>
                                                </div>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    <Button size="sm" onClick={openCreateDrawer}>
                                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                                        Add New Leave Type
                                    </Button>
                                </div>
                            </div>

                            <Card className="overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b bg-muted/50 text-muted-foreground">
                                            <tr>
                                                <th className="px-4 py-3 font-semibold">Leave Type</th>
                                                <th className="px-4 py-3 font-semibold">No. of Leaves</th>
                                                <th className="px-4 py-3 font-semibold">Monthly Limit</th>
                                                <th className="px-4 py-3 font-semibold">Leave Paid Status</th>
                                                <th className="px-4 py-3 font-semibold">Departments</th>
                                                <th className="px-4 py-3 font-semibold">Designations &amp; Roles</th>
                                                <th className="px-4 py-3 text-right font-semibold">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {leaveTypes.map((lt) => {
                                                const isExpanded = expandedTypeId === lt.id;
                                                const deptCount = lt.department.length;
                                                const desigCount = lt.designation.length;
                                                const roleCount = lt.role.length;

                                                return (
                                                    <tr key={lt.id} className="align-top hover:bg-muted/20">
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-2 font-semibold text-foreground">
                                                                <span
                                                                    className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                                                                    style={{ backgroundColor: lt.color }}
                                                                />
                                                                <span>{lt.name}</span>
                                                                {lt.badge_code && (
                                                                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                                                                        {lt.badge_code}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                                                {lt.show_counter_on_create ? (
                                                                    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                                                        <CheckCircle2 className="h-2.5 w-2.5" />
                                                                        Quota Visible on Apply
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                                                        <EyeOff className="h-2.5 w-2.5" />
                                                                        Quota Hidden on Apply
                                                                    </span>
                                                                )}
                                                                {lt.custom_overrides_count > 0 && (
                                                                    <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                                                                        {lt.custom_overrides_count} custom employee quotas
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="px-4 py-3 font-semibold tabular-nums text-sm">
                                                            {lt.annual_quota}
                                                        </td>

                                                        <td className="px-4 py-3 tabular-nums">
                                                            {lt.monthly_limit > 0 ? lt.monthly_limit : '—'}
                                                        </td>

                                                        <td className="px-4 py-3">
                                                            <Badge variant={lt.paid ? 'success' : 'outline'}>
                                                                {lt.paid ? 'Paid' : 'Unpaid'}
                                                            </Badge>
                                                        </td>

                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-1.5">
                                                                <Badge variant="outline" className="font-normal">
                                                                    {deptCount === 0 || deptCount >= departments.length
                                                                        ? `All Departments (${departments.length})`
                                                                        : `${deptCount} / ${departments.length} Departments`}
                                                                </Badge>
                                                            </div>
                                                            {isExpanded && lt.department.length > 0 && (
                                                                <ol className="mt-2 max-h-44 list-decimal space-y-0.5 overflow-y-auto pl-4 text-[11px] text-muted-foreground">
                                                                    {lt.department.map((id) => (
                                                                        <li key={id}>{deptMap.get(String(id)) ?? `#${id}`}</li>
                                                                    ))}
                                                                </ol>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-3">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <Badge variant="outline" className="font-normal">
                                                                    {desigCount === 0 || desigCount >= designations.length
                                                                        ? `All Designations (${designations.length})`
                                                                        : `${desigCount} / ${designations.length} Designations`}
                                                                </Badge>
                                                                <Badge variant="secondary" className="font-normal">
                                                                    {roleCount === 0 || roleCount >= roles.length
                                                                        ? `All Roles (${roles.length})`
                                                                        : `${roleCount} Roles`}
                                                                </Badge>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedTypeId(isExpanded ? null : lt.id)}
                                                                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                                                                >
                                                                    {isExpanded ? (
                                                                        <>
                                                                            Hide list <ChevronUp className="h-3 w-3" />
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            View list <ChevronDown className="h-3 w-3" />
                                                                        </>
                                                                    )}
                                                                </button>
                                                            </div>
                                                            {isExpanded && (
                                                                <div className="mt-2 space-y-2">
                                                                    {lt.role.length > 0 && (
                                                                        <div className="text-[11px] text-muted-foreground">
                                                                            <span className="font-semibold text-foreground">Roles: </span>
                                                                            {lt.role.map((id) => roleMap.get(String(id)) ?? `#${id}`).join(', ')}
                                                                        </div>
                                                                    )}
                                                                    {lt.designation.length > 0 && (
                                                                        <ol className="max-h-44 list-decimal space-y-0.5 overflow-y-auto pl-4 text-[11px] text-muted-foreground">
                                                                            {lt.designation.map((id) => (
                                                                                <li key={id}>{desigMap.get(String(id)) ?? `#${id}`}</li>
                                                                            ))}
                                                                        </ol>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-3 text-right">
                                                            <div className="inline-flex items-center justify-end gap-1">
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => openEditDrawer(lt)}
                                                                    className="h-7 px-2.5 text-xs"
                                                                >
                                                                    <Pencil className="mr-1 h-3 w-3" />
                                                                    Edit
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => handleDeleteLeaveType(lt)}
                                                                    className="h-7 px-2 text-destructive hover:text-destructive"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        </TabsContent>
                    )}

                    {/* 2. LEAVE GENERAL SETTINGS */}
                    {canManageLeaves && (
                        <TabsContent value="leaves">
                            <Card className="max-w-2xl p-6">
                                <form onSubmit={submitLeaves} className="space-y-4">
                                    <div>
                                        <Label>Leaves Count Start From</Label>
                                        <Select
                                            value={leaveForm.data.leaves_start_from}
                                            onValueChange={(v) =>
                                                leaveForm.setData('leaves_start_from', v as 'joining_date' | 'year_start')
                                            }
                                        >
                                            <SelectTrigger className="mt-1 h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="joining_date">Count leaves from date of joining</SelectItem>
                                                <SelectItem value="year_start">Count leaves from start of the year</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {leaveForm.data.leaves_start_from === 'year_start' && (
                                        <div>
                                            <Label>Year Starts From</Label>
                                            <Select
                                                value={String(leaveForm.data.year_starts_from)}
                                                onValueChange={(v) => leaveForm.setData('year_starts_from', Number(v))}
                                            >
                                                <SelectTrigger className="mt-1 h-9">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {MONTHS.map((m) => (
                                                        <SelectItem key={m.value} value={String(m.value)}>
                                                            {m.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    )}

                                    <div>
                                        <Label>Reporting Manager Approval Rule</Label>
                                        <Select
                                            value={leaveForm.data.manager_permission}
                                            onValueChange={(v) =>
                                                leaveForm.setData(
                                                    'manager_permission',
                                                    v as 'pre-approve' | 'approved' | 'cannot-approve',
                                                )
                                            }
                                        >
                                            <SelectTrigger className="mt-1 h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="pre-approve">Reporting Manager can Pre-Approve</SelectItem>
                                                <SelectItem value="approved">Reporting Manager can Approve directly</SelectItem>
                                                <SelectItem value="cannot-approve">Reporting Manager cannot Approve</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="pt-2">
                                        <Button type="submit" disabled={leaveForm.processing}>
                                            Save Leave General Settings
                                        </Button>
                                    </div>
                                </form>
                            </Card>
                        </TabsContent>
                    )}

                    {/* 3. ATTENDANCE SETTINGS */}
                    {canManageAttendance && (
                        <TabsContent value="attendance">
                            <Card className="max-w-3xl p-6">
                                <form onSubmit={submitAttendance} className="space-y-4">
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div>
                                            <Label>Office Start Time</Label>
                                            <Input
                                                type="time"
                                                value={attForm.data.office_start_time}
                                                onChange={(e) => attForm.setData('office_start_time', e.target.value)}
                                                className="mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label>Office End Time</Label>
                                            <Input
                                                type="time"
                                                value={attForm.data.office_end_time}
                                                onChange={(e) => attForm.setData('office_end_time', e.target.value)}
                                                className="mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label>Half-Day Mark Time</Label>
                                            <Input
                                                type="time"
                                                value={attForm.data.halfday_mark_time}
                                                onChange={(e) => attForm.setData('halfday_mark_time', e.target.value)}
                                                className="mt-1"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div>
                                            <Label>Late Grace (Minutes)</Label>
                                            <Input
                                                type="number"
                                                value={attForm.data.late_mark_duration}
                                                onChange={(e) => attForm.setData('late_mark_duration', Number(e.target.value))}
                                                className="mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label>Max Clock-ins Per Day</Label>
                                            <Input
                                                type="number"
                                                value={attForm.data.clockin_in_day}
                                                onChange={(e) => attForm.setData('clockin_in_day', Number(e.target.value))}
                                                className="mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label>Default Shift</Label>
                                            <Select
                                                value={attForm.data.default_shift_id}
                                                onValueChange={(v) => attForm.setData('default_shift_id', v)}
                                            >
                                                <SelectTrigger className="mt-1 h-9">
                                                    <SelectValue placeholder="Select shift" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">None</SelectItem>
                                                    {shifts.map((s) => (
                                                        <SelectItem key={s.id} value={String(s.id)}>
                                                            {s.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div>
                                        <Label>Office Open Days</Label>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {DAYS.map((d) => {
                                                const active = attForm.data.office_open_days.includes(d.value);
                                                return (
                                                    <button
                                                        key={d.value}
                                                        type="button"
                                                        onClick={() => toggleOpenDay(d.value)}
                                                        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                                            active
                                                                ? 'border-primary bg-primary text-primary-foreground'
                                                                : 'border-border bg-background text-muted-foreground'
                                                        }`}
                                                    >
                                                        {d.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-6 pt-2 text-sm">
                                        <label className="inline-flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={attForm.data.employee_clock_in_out}
                                                onChange={(e) => attForm.setData('employee_clock_in_out', e.target.checked)}
                                            />
                                            Allow employee self clock-in/out
                                        </label>
                                        <label className="inline-flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={attForm.data.show_clock_in_button}
                                                onChange={(e) => attForm.setData('show_clock_in_button', e.target.checked)}
                                            />
                                            Show clock-in button on dashboard
                                        </label>
                                    </div>

                                    <div className="pt-2">
                                        <Button type="submit" disabled={attForm.processing}>
                                            Save Attendance Settings
                                        </Button>
                                    </div>
                                </form>
                            </Card>
                        </TabsContent>
                    )}
                </Tabs>

                {/* ADD / EDIT LEAVE TYPE DRAWER (3 Tabs: General | Entitlement | Applicability) */}
                <ActionDrawer
                    open={drawerOpen}
                    onOpenChange={setDrawerOpen}
                    title={editingType ? `Edit Leave Type — ${editingType.name}` : 'Add New Leave Type'}
                    description="Configure General quota rules, Entitlement conditions, and Applicability scopes"
                    size="xl"
                    footer={
                        <>
                            <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" form="leave-type-form" size="sm" disabled={ltForm.processing}>
                                {editingType ? 'Save Changes' : 'Create Leave Type'}
                            </Button>
                        </>
                    }
                >
                    <form id="leave-type-form" onSubmit={submitLeaveType} className="space-y-4">
                        <Tabs
                            value={modalTab}
                            onValueChange={(v) => setModalTab(v as 'general' | 'entitlement' | 'applicability')}
                            className="w-full"
                        >
                            <TabsList aria-label="Leave type configuration sections" className="w-full justify-start">
                                <TabsTrigger value="general">General</TabsTrigger>
                                <TabsTrigger value="entitlement">Entitlement</TabsTrigger>
                                <TabsTrigger value="applicability">Applicability</TabsTrigger>
                            </TabsList>

                            {/* TAB 1: GENERAL */}
                            <TabsContent value="general" className="space-y-4 pt-1">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div className="space-y-1.5">
                                        <Label>Leave Type *</Label>
                                        <Input
                                            required
                                            value={ltForm.data.name}
                                            onChange={(e) => ltForm.setData('name', e.target.value)}
                                            placeholder="e.g. Casual"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Leave Paid Status</Label>
                                        <Select
                                            value={ltForm.data.paid ? '1' : '0'}
                                            onValueChange={(v) => ltForm.setData('paid', v === '1')}
                                        >
                                            <SelectTrigger className="h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="1">Paid</SelectItem>
                                                <SelectItem value="0">Unpaid</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>No. of Leaves (Annual Quota) *</Label>
                                        <Input
                                            type="number"
                                            min={0}
                                            max={365}
                                            required
                                            value={ltForm.data.annual_quota}
                                            onChange={(e) => ltForm.setData('annual_quota', Number(e.target.value))}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div className="space-y-1.5">
                                        <Label>Monthly Limit *</Label>
                                        <Input
                                            type="number"
                                            min={0}
                                            max={31}
                                            required
                                            value={ltForm.data.monthly_limit}
                                            onChange={(e) => ltForm.setData('monthly_limit', Number(e.target.value))}
                                        />
                                        <p className="text-[11px] text-muted-foreground">Set 0 for no monthly limit</p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Color Code</Label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                value={ltForm.data.color}
                                                onChange={(e) => ltForm.setData('color', e.target.value)}
                                                placeholder="#0F29C0"
                                                className="font-mono"
                                            />
                                            <input
                                                type="color"
                                                aria-label="Pick leave type color"
                                                value={/^#[0-9a-fA-F]{6}$/.test(ltForm.data.color) ? ltForm.data.color : '#0F29C0'}
                                                onChange={(e) => ltForm.setData('color', e.target.value)}
                                                className="h-9 w-10 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0.5"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Badge Code / Short Code</Label>
                                        <Input
                                            value={ltForm.data.badge_code}
                                            onChange={(e) => ltForm.setData('badge_code', e.target.value)}
                                            placeholder="e.g. EVL, S, EA"
                                            maxLength={10}
                                        />
                                        <p className="text-[11px] text-muted-foreground">
                                            Custom badge abbreviation in report (Optional)
                                        </p>
                                    </div>
                                </div>

                                <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                                    <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="mt-0.5"
                                            checked={ltForm.data.show_in_report_grid}
                                            onChange={(e) => ltForm.setData('show_in_report_grid', e.target.checked)}
                                        />
                                        <div>
                                            <div className="font-medium">Show in Attendance Report Grid</div>
                                            <div className="text-[11px] text-muted-foreground">
                                                Display summary column in online attendance grid
                                            </div>
                                        </div>
                                    </label>

                                    <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="mt-0.5"
                                            checked={ltForm.data.show_in_report_csv}
                                            onChange={(e) => ltForm.setData('show_in_report_csv', e.target.checked)}
                                        />
                                        <div>
                                            <div className="font-medium">Show in CSV / Excel Export</div>
                                            <div className="text-[11px] text-muted-foreground">
                                                Include column in exported attendance CSV files
                                            </div>
                                        </div>
                                    </label>

                                    <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="mt-0.5"
                                            checked={ltForm.data.show_counter_on_create}
                                            onChange={(e) => ltForm.setData('show_counter_on_create', e.target.checked)}
                                        />
                                        <div>
                                            <div className="font-medium">Show Quota Counter on Apply Leave</div>
                                            <div className="text-[11px] text-muted-foreground">
                                                Display remaining balance card on Apply Leave form
                                            </div>
                                        </div>
                                    </label>
                                </Card>

                                {editingType && (
                                    <Card className="space-y-2 border-primary/25 bg-primary/5 p-3.5">
                                        <Label className="text-xs font-semibold">
                                            How should changing &quot;No. of Leaves&quot; update employee quotas?
                                        </Label>
                                        <Select
                                            value={ltForm.data.quota_sync_mode}
                                            onValueChange={(v) =>
                                                ltForm.setData(
                                                    'quota_sync_mode',
                                                    v as 'preserve_custom' | 'overwrite_all' | 'none',
                                                )
                                            }
                                        >
                                            <SelectTrigger className="h-9 bg-background">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="preserve_custom">
                                                    Update standard employees &amp; preserve custom individual overrides (Recommended)
                                                </SelectItem>
                                                <SelectItem value="overwrite_all">
                                                    Overwrite ALL employees (including {editingType.custom_overrides_count} custom overrides)
                                                </SelectItem>
                                                <SelectItem value="none">
                                                    Only apply to future employees (keep all existing employee quotas as-is)
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </Card>
                                )}
                            </TabsContent>

                            {/* TAB 2: ENTITLEMENT */}
                            <TabsContent value="entitlement" className="space-y-4 pt-1">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label>Effective After Joining</Label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                min={0}
                                                placeholder="0 (Immediate)"
                                                value={ltForm.data.effective_after}
                                                onChange={(e) => ltForm.setData('effective_after', e.target.value)}
                                            />
                                            <Select
                                                value={ltForm.data.effective_type}
                                                onValueChange={(v) => ltForm.setData('effective_type', v as 'days' | 'months')}
                                            >
                                                <SelectTrigger className="h-9 w-32 shrink-0">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="days">Days</SelectItem>
                                                    <SelectItem value="months">Months</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                            Leave blank for immediate eligibility from date of joining.
                                        </p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Unused Leaves Handling</Label>
                                        <Select
                                            value={ltForm.data.unused_leave}
                                            onValueChange={(v) =>
                                                ltForm.setData('unused_leave', v as 'carry forward' | 'lapse' | 'paid')
                                            }
                                        >
                                            <SelectTrigger className="h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="carry forward">Carry Forward</SelectItem>
                                                <SelectItem value="lapse">Lapse at Cycle End</SelectItem>
                                                <SelectItem value="paid">Paid / Encashable</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                                    <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={ltForm.data.allowed_probation}
                                            onChange={(e) => ltForm.setData('allowed_probation', e.target.checked)}
                                        />
                                        Allowed in Probation Period
                                    </label>

                                    <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={ltForm.data.allowed_notice}
                                            onChange={(e) => ltForm.setData('allowed_notice', e.target.checked)}
                                        />
                                        Allowed in Notice Period
                                    </label>

                                    <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={ltForm.data.encashed}
                                            onChange={(e) => ltForm.setData('encashed', e.target.checked)}
                                        />
                                        Allow Encashment
                                    </label>
                                </Card>
                            </TabsContent>

                            {/* TAB 3: APPLICABILITY */}
                            <TabsContent value="applicability" className="space-y-4 pt-1">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Card className="p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-semibold">Gender ({ltForm.data.gender.length})</Label>
                                            <button
                                                type="button"
                                                onClick={() => ltForm.setData('gender', ['male', 'female', 'others'])}
                                                className="text-[11px] text-primary hover:underline cursor-pointer"
                                            >
                                                Select All
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap gap-3">
                                            {GENDERS.map((g) => (
                                                <label key={g.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={ltForm.data.gender.includes(g.id)}
                                                        onChange={() => toggleArrayItem('gender', g.id)}
                                                    />
                                                    {g.label}
                                                </label>
                                            ))}
                                        </div>
                                    </Card>

                                    <Card className="p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-semibold">
                                                Marital Status ({ltForm.data.marital_status.length})
                                            </Label>
                                            <button
                                                type="button"
                                                onClick={() => ltForm.setData('marital_status', ['married', 'unmarried'])}
                                                className="text-[11px] text-primary hover:underline cursor-pointer"
                                            >
                                                Select All
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap gap-3">
                                            {MARITAL_STATUSES.map((m) => (
                                                <label key={m.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={ltForm.data.marital_status.includes(m.id)}
                                                        onChange={() => toggleArrayItem('marital_status', m.id)}
                                                    />
                                                    {m.label}
                                                </label>
                                            ))}
                                        </div>
                                    </Card>
                                </div>

                                {/* ROLES */}
                                <Card className="p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-semibold">
                                            Applicable Roles ({ltForm.data.role.length} / {roles.length})
                                        </Label>
                                        <div className="flex gap-3 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() => ltForm.setData('role', allRoleIds)}
                                                className="text-primary hover:underline cursor-pointer"
                                            >
                                                Select All
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => ltForm.setData('role', [])}
                                                className="text-muted-foreground hover:underline cursor-pointer"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                        {roles.map((r) => {
                                            const id = String(r.id);
                                            return (
                                                <label key={r.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={ltForm.data.role.includes(id)}
                                                        onChange={() => toggleArrayItem('role', id)}
                                                    />
                                                    <span className="truncate">{r.display_name || r.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </Card>

                                {/* DEPARTMENTS & DESIGNATIONS */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Card className="p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-semibold">
                                                Departments ({ltForm.data.department.length} / {departments.length})
                                            </Label>
                                            <div className="flex gap-3 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => ltForm.setData('department', allDeptIds)}
                                                    className="text-primary hover:underline cursor-pointer"
                                                >
                                                    Select All
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => ltForm.setData('department', [])}
                                                    className="text-muted-foreground hover:underline cursor-pointer"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input
                                                value={deptSearch}
                                                onChange={(e) => setDeptSearch(e.target.value)}
                                                placeholder="Search department..."
                                                className="h-8 pl-8 text-xs"
                                            />
                                        </div>
                                        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                                            {filteredDepts.map((d) => {
                                                const id = String(d.id);
                                                return (
                                                    <label key={d.id} className="flex items-center gap-2 text-xs cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={ltForm.data.department.includes(id)}
                                                            onChange={() => toggleArrayItem('department', id)}
                                                        />
                                                        <span className="truncate">{d.name}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </Card>

                                    <Card className="p-3.5 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-semibold">
                                                Designations ({ltForm.data.designation.length} / {designations.length})
                                            </Label>
                                            <div className="flex gap-3 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => ltForm.setData('designation', allDesigIds)}
                                                    className="text-primary hover:underline cursor-pointer"
                                                >
                                                    Select All
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => ltForm.setData('designation', [])}
                                                    className="text-muted-foreground hover:underline cursor-pointer"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input
                                                value={desigSearch}
                                                onChange={(e) => setDesigSearch(e.target.value)}
                                                placeholder="Search designation..."
                                                className="h-8 pl-8 text-xs"
                                            />
                                        </div>
                                        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                                            {filteredDesignations.map((d) => {
                                                const id = String(d.id);
                                                return (
                                                    <label key={d.id} className="flex items-center gap-2 text-xs cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={ltForm.data.designation.includes(id)}
                                                            onChange={() => toggleArrayItem('designation', id)}
                                                        />
                                                        <span className="truncate">{d.name}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </Card>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </form>
                </ActionDrawer>
            </div>
        </AppLayout>
    );
}
