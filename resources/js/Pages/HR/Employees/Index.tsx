import { useEffect, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, Download, ExternalLink, Eye, FileText, KeyRound, MoreHorizontal, Pencil, Plus, RotateCcw, Search, ShieldAlert, Trash2 } from 'lucide-react';
import type { SharedProps } from '@/types';
import {
    PermissionMatrixTable,
    type PermissionModuleRow,
    type PermissionSlotItem,
    type ScopeValue,
} from '@/components/erp/PermissionMatrixTable';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import {
    EmployeeLeaveQuotasPanel,
    type EmployeeQuotaItem,
} from '@/components/erp/EmployeeLeaveQuotasPanel';
import { PageHeader } from '@/components/erp/PageHeader';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AvatarUpload } from '@/components/ui/avatar-upload';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatInitials } from '@/lib/utils';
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
import { Textarea } from '@/components/ui/textarea';

interface EmployeeRow {
    id: number;
    user_id: number;
    employee_code: string;
    name: string;
    email: string;
    mobile: string;
    country_id: number | null;
    country: string;
    country_phonecode: number | null;
    gender: string;
    locale: string;
    image_url: string | null;
    role: string;
    role_label?: string;
    customised_permissions?: boolean;
    status: string;
    login_allowed: boolean;
    email_notifications: boolean;
    department_id: number | null;
    department: string;
    designation_id: number | null;
    designation: string;
    reporting_manager_id: number | null;
    reporting_manager: string;
    reporting_manager_image_url: string | null;
    joining_date: string;
    date_of_birth: string;
    address: string;
    about_me: string;
    hourly_rate: string;
    slack_username: string;
    skills: string;
    employment_type: string;
    marital_status: string;
    extension_no: string;
    cnic_passport: string;
    father_husband_name: string;
}

interface Props {
    employees: {
        data: EmployeeRow[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; active: number; inactive: number; departments: number };
    filters: { search: string; department_id: string; status: string; per_page: number };
    nextEmployeeCode: string;
    departments: Array<{ id: number; name: string }>;
    designations: Array<{ id: number; name: string }>;
    managers: Array<{ id: number; name: string; image_url: string | null; initials: string }>;
    countries: Array<{ id: number; iso: string; nicename: string; phonecode: number }>;
    roles: Array<{ id: number; name: string; display_name?: string | null }>;
    can?: {
        view_scope: string;
        add: boolean;
        edit_scope: string;
        delete_scope: string;
        change_role: boolean;
        manage_permissions: boolean;
        update_leaves_quota?: boolean;
    };
}

const DEFAULT_COUNTRY_ID = '162'; // Pakistan (fallback handled if missing)

export default function EmployeesIndex({
    employees,
    stats,
    filters,
    nextEmployeeCode,
    departments,
    designations,
    managers,
    countries,
    roles,
    can,
}: Props) {
    const authUser = usePage<SharedProps>().props.auth.user;
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [detailRow, setDetailRow] = useState<EmployeeRow | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileData, setProfileData] = useState<{
        documents: Array<{ id: number; name: string; filename: string; url: string | null; created_at: string | null }>;
        contacts: Array<{ id: number; name: string; relationship: string | null; mobile: string | null; email: string | null }>;
        quotas: EmployeeQuotaItem[];
        recent_leaves: Array<{ id: number; type: string; color: string; date: string; duration: string; status: string }>;
        can_update_quotas?: boolean;
    } | null>(null);

    const docForm = useForm({ name: '', file: null as File | null });
    const contactForm = useForm({ name: '', relationship: '', mobile: '', email: '' });

    const loadProfile = (row: EmployeeRow) => {
        setDetailRow(row);
        setProfileLoading(true);
        fetch(`/employees/${row.id}/profile`)
            .then((r) => r.json())
            .then((d) => setProfileData(d))
            .catch(() => setProfileData(null))
            .finally(() => setProfileLoading(false));
    };
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingUserId, setEditingUserId] = useState<number | null>(null);
    const [editingImageUrl, setEditingImageUrl] = useState<string | null>(null);

    const pakistan = countries.find((c) => c.nicename.toLowerCase() === 'pakistan');
    const initialCountry = pakistan ?? countries[0];

    const today = new Date().toISOString().slice(0, 10);

    const form = useForm({
        employee_code: nextEmployeeCode,
        name: '',
        email: '',
        password: '',
        designation_id: '',
        department_id: '',
        image: null as File | null,
        country_id: initialCountry ? String(initialCountry.id) : DEFAULT_COUNTRY_ID,
        country_phonecode: initialCountry ? String(initialCountry.phonecode) : '92',
        mobile: '',
        gender: 'male',
        joining_date: today,
        date_of_birth: '',
        reporting_manager_id: '',
        locale: 'en',
        role: 'employee',
        status: 'active',
        address: '',
        about_me: '',
        login_allowed: true,
        email_notifications: true,
        hourly_rate: '',
        slack_username: '',
        skills: '',
        employment_type: '',
        marital_status: 'unmarried',
        extension_no: '',
        cnic_passport: '',
        father_husband_name: '',
    });

    const resetForCreate = () => {
        setEditingId(null);
        setEditingUserId(null);
        setEditingImageUrl(null);
        form.setData({
            employee_code: nextEmployeeCode,
            name: '',
            email: '',
            password: '',
            designation_id: '',
            department_id: '',
            image: null,
            country_id: initialCountry ? String(initialCountry.id) : DEFAULT_COUNTRY_ID,
            country_phonecode: initialCountry ? String(initialCountry.phonecode) : '92',
            mobile: '',
            gender: 'male',
            joining_date: today,
            date_of_birth: '',
            reporting_manager_id: '',
            locale: 'en',
            role: 'employee',
            status: 'active',
            address: '',
            about_me: '',
            login_allowed: true,
            email_notifications: true,
            hourly_rate: '',
            slack_username: '',
            skills: '',
            employment_type: '',
            marital_status: 'unmarried',
            extension_no: '',
            cnic_passport: '',
            father_husband_name: '',
        });
        form.clearErrors();
    };

    const openCreate = () => {
        resetForCreate();
        setDrawerOpen(true);
    };

    const openEdit = (row: EmployeeRow) => {
        setEditingId(row.id);
        setEditingUserId(row.user_id);
        setEditingImageUrl(row.image_url);
        form.setData({
            employee_code: row.employee_code,
            name: row.name,
            email: row.email,
            password: '',
            designation_id: row.designation_id ? String(row.designation_id) : '',
            department_id: row.department_id ? String(row.department_id) : '',
            image: null,
            country_id: row.country_id ? String(row.country_id) : (initialCountry ? String(initialCountry.id) : ''),
            country_phonecode: row.country_phonecode ? String(row.country_phonecode) : (initialCountry ? String(initialCountry.phonecode) : '92'),
            mobile: row.mobile,
            gender: row.gender || 'male',
            joining_date: row.joining_date || today,
            date_of_birth: row.date_of_birth || '',
            reporting_manager_id: row.reporting_manager_id ? String(row.reporting_manager_id) : '',
            locale: row.locale || 'en',
            role: row.role || 'employee',
            status: row.status || 'active',
            address: row.address,
            about_me: row.about_me,
            login_allowed: row.login_allowed,
            email_notifications: row.email_notifications,
            hourly_rate: row.hourly_rate,
            slack_username: row.slack_username,
            skills: row.skills,
            employment_type: row.employment_type,
            marital_status: row.marital_status || 'unmarried',
            extension_no: row.extension_no,
            cnic_passport: row.cnic_passport,
            father_husband_name: row.father_husband_name,
        });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const handleValidationErrors = (errs: Record<string, string>) => {
        const list = Object.values(errs);
        if (list.length > 0) {
            toast.error(list.length === 1 ? list[0] : `Please fix ${list.length} validation errors before saving.`);
        }
    };

    const submitEmployee = (addMore = false) => {
        if (editingId) {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(`/employees/${editingId}`, {
                forceFormData: true,
                onSuccess: () => {
                    form.transform((data) => data);
                    setDrawerOpen(false);
                    toast.success('Employee updated successfully.');
                },
                onError: handleValidationErrors,
            });
            return;
        }

        form.transform((data) => data);

        form.post('/employees', {
            forceFormData: true,
            onSuccess: () => {
                toast.success('Employee saved successfully.');
                if (addMore) {
                    resetForCreate();
                } else {
                    setDrawerOpen(false);
                }
            },
            onError: handleValidationErrors,
        });
    };

    const applyFilter = (patch: Partial<typeof filters>) => {
        router.get(
            '/employees',
            { ...filters, search, ...patch },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const renderYesNo = (field: 'login_allowed' | 'email_notifications') => (
        <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
            <button
                type="button"
                onClick={() => form.setData(field, true)}
                className={`px-3 py-1 rounded-sm text-xs font-medium cursor-pointer transition-colors ${
                    form.data[field] ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
            >
                Yes
            </button>
            <button
                type="button"
                onClick={() => form.setData(field, false)}
                className={`px-3 py-1 rounded-sm text-xs font-medium cursor-pointer transition-colors ${
                    !form.data[field] ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
            >
                No
            </button>
        </div>
    );

    return (
        <AppLayout>
            <Head title="Employees" />

            <PageHeader
                title="Employees"
                description="Manage employee profiles, departments, designations, and employment details."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Employees' },
                ]}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <a href="/employees/export" download>
                                <Download /> Export CSV
                            </a>
                        </Button>
                        {(!can || can.add) && (
                            <Button onClick={openCreate}>
                                <Plus /> Add Employee
                            </Button>
                        )}
                    </>
                }
            />

            <div className="space-y-4">
                <KpiStrip
                    metrics={[
                        { label: 'Total Employees', value: String(stats.total), tone: 'neutral' },
                        { label: 'Active', value: String(stats.active), tone: 'success' },
                        { label: 'Inactive', value: String(stats.inactive), tone: 'danger' },
                        { label: 'Departments', value: String(stats.departments), tone: 'info' },
                    ]}
                />

                <div className="flex flex-wrap items-center gap-2">
                    <form
                        className="relative w-full sm:w-64"
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ search });
                        }}
                    >
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, ID, CNIC, ext..."
                            className="pl-8"
                        />
                    </form>

                    <Select value={filters.department_id} onValueChange={(v) => applyFilter({ department_id: v })}>
                        <SelectTrigger className="w-44"><SelectValue placeholder="Department" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Departments</SelectItem>
                            {departments.map((d) => (
                                <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={filters.status} onValueChange={(v) => applyFilter({ status: v })}>
                        <SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                            <SelectItem value="all">All Status</SelectItem>
                        </SelectContent>
                    </Select>

                    {(filters.search !== '' || filters.department_id !== 'all' || filters.status !== 'active') && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setSearch('');
                                router.get('/employees', { status: 'active' }, { preserveScroll: true });
                            }}
                        >
                            Clear Filters
                        </Button>
                    )}
                </div>

                {employees.data.length === 0 ? (
                    <EmptyState
                        title="No employees found"
                        description="Adjust search or filter criteria."
                        actionLabel="Clear Filters"
                        onAction={() => {
                            setSearch('');
                            router.get('/employees');
                        }}
                    />
                ) : (
                    <Card className="overflow-hidden">
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                        <th className="px-4 py-2.5">Emp ID</th>
                                        <th className="px-4 py-2.5">Employee</th>
                                        <th className="px-4 py-2.5">Department</th>
                                        <th className="px-4 py-2.5">Designation</th>
                                        <th className="px-4 py-2.5">User Role</th>
                                        <th className="px-4 py-2.5">Reports To</th>
                                        <th className="px-4 py-2.5">Status</th>
                                        <th className="px-4 py-2.5 text-right w-14">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {employees.data.map((row) => (
                                        <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                            <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                                                {row.employee_code}
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <div className="flex items-center gap-2.5">
                                                    <Avatar className="h-7 w-7 shrink-0">
                                                        {row.image_url && <AvatarImage src={row.image_url} alt={row.name} />}
                                                        <AvatarFallback>{formatInitials(row.name)}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/employees/${row.id}`}
                                                            className="font-medium text-foreground hover:text-primary cursor-pointer truncate block"
                                                        >
                                                            {row.name}
                                                        </Link>
                                                        <div className="text-[11px] text-muted-foreground truncate">{row.email || '—'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{row.department}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground">{row.designation}</td>
                                            <td className="px-4 py-2.5">
                                                {(!can || can.change_role) ? (
                                                    <Select
                                                        value={row.role}
                                                        onValueChange={(newRole) => {
                                                            if (newRole === row.role) return;
                                                            router.patch(
                                                                `/employees/${row.id}/role`,
                                                                { role: newRole },
                                                                {
                                                                    preserveScroll: true,
                                                                    preserveState: true,
                                                                    onSuccess: () => toast.success(`${row.name}'s role updated.`),
                                                                    onError: () => toast.error('Failed to update role.'),
                                                                },
                                                            );
                                                        }}
                                                    >
                                                        <SelectTrigger className="h-7 w-[155px] text-[11px]">
                                                            <SelectValue>{row.role_label || row.role}</SelectValue>
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {roles.map((r) => (
                                                                <SelectItem key={r.id} value={r.name} className="text-[11px]">
                                                                    {r.display_name || r.name}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                ) : (
                                                    <Badge variant="outline" className="text-[11px]">
                                                        {row.role_label || row.role}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5 text-muted-foreground">
                                                {row.reporting_manager && row.reporting_manager !== '—' ? (
                                                    <div className="flex items-center gap-2">
                                                        <Avatar className="h-6 w-6 shrink-0">
                                                            {row.reporting_manager_image_url && (
                                                                <AvatarImage src={row.reporting_manager_image_url} alt={row.reporting_manager} />
                                                            )}
                                                            <AvatarFallback className="text-[9px]">
                                                                {formatInitials(row.reporting_manager)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <span className="truncate">{row.reporting_manager}</span>
                                                    </div>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>
                                                    {row.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon-sm">
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem asChild>
                                                            <Link href={`/employees/${row.id}`}>
                                                                <ExternalLink /> Full Profile Page
                                                            </Link>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem onSelect={() => loadProfile(row)}>
                                                            <Eye /> Quick View
                                                        </DropdownMenuItem>
                                                        {(!can || can.manage_permissions) && (
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/employees/${row.id}?tab=permissions`}>
                                                                    <KeyRound /> Manage Permissions
                                                                </Link>
                                                            </DropdownMenuItem>
                                                        )}
                                                        {(!can ||
                                                            can.edit_scope === 'all' ||
                                                            (can.edit_scope !== 'none' && row.user_id === authUser?.id)) && (
                                                            <DropdownMenuItem onSelect={() => openEdit(row)}>
                                                                <Pencil /> Edit
                                                            </DropdownMenuItem>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="md:hidden divide-y divide-border">
                            {employees.data.map((row) => (
                                <div key={row.id} className="p-3.5 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span className="font-mono text-[10px] text-muted-foreground">{row.employee_code}</span>
                                            <Link
                                                href={`/employees/${row.id}`}
                                                className="block text-left text-xs font-semibold text-foreground hover:text-primary"
                                            >
                                                {row.name}
                                            </Link>
                                            <p className="text-[11px] text-muted-foreground">
                                                {row.designation} · {row.department}
                                            </p>
                                        </div>
                                        <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>
                                            {row.status}
                                        </Badge>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <TablePagination
                            currentPage={employees.current_page}
                            lastPage={employees.last_page}
                            total={employees.total}
                            perPage={filters.per_page}
                            prevPageUrl={employees.prev_page_url}
                            nextPageUrl={employees.next_page_url}
                            label="employees"
                            onPerPageChange={(size) => applyFilter({ per_page: size })}
                        />
                    </Card>
                )}
            </div>

            {/* Full Production Employee Add / Edit Drawer */}
            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                size="xl"
                title={editingId ? 'Edit Employee' : 'Add Employee'}
                description="Account details and employment records."
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <div className="flex items-center gap-2">
                            {!editingId && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={form.processing}
                                    onClick={() => submitEmployee(true)}
                                >
                                    Save &amp; Add More
                                </Button>
                            )}
                            <Button
                                type="button"
                                disabled={form.processing}
                                onClick={() => submitEmployee(false)}
                            >
                                {form.processing ? 'Saving...' : 'Save'}
                            </Button>
                        </div>
                    </>
                }
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        submitEmployee(false);
                    }}
                    className="space-y-5"
                >
                    {/* SECTION 1: Account Details */}
                    <section className="rounded-md border border-border bg-card p-4 space-y-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
                            Account Details
                        </h3>

                        <div className="space-y-1.5">
                            <Label>Profile Picture</Label>
                            <AvatarUpload
                                file={form.data.image}
                                existingUrl={editingImageUrl}
                                name={form.data.name}
                                invalid={Boolean(form.errors.image)}
                                onChange={(file) => form.setData('image', file)}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label required>Employee ID</Label>
                                <Input
                                    value={form.data.employee_code}
                                    onChange={(e) => form.setData('employee_code', e.target.value)}
                                />
                                {form.errors.employee_code && <p className="text-[11px] text-destructive">{form.errors.employee_code}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Employee Name</Label>
                                <Input
                                    placeholder="Full name"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                />
                                {form.errors.name && <p className="text-[11px] text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Employee Email</Label>
                                <Input
                                    type="email"
                                    placeholder="name@badarexpo.com"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                />
                                {form.errors.email && <p className="text-[11px] text-destructive">{form.errors.email}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label required={!editingId}>Password</Label>
                                <Input
                                    type="password"
                                    placeholder={editingId ? 'Leave blank to keep current' : 'Must have at least 8 characters'}
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                />
                                {form.errors.password && <p className="text-[11px] text-destructive">{form.errors.password}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Designation</Label>
                                <Combobox
                                    value={form.data.designation_id}
                                    onValueChange={(v) => form.setData('designation_id', v)}
                                    options={designations.map((d) => ({ value: String(d.id), label: d.name }))}
                                    placeholder="--"
                                />
                                {form.errors.designation_id && <p className="text-[11px] text-destructive">{form.errors.designation_id}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Department</Label>
                                <Combobox
                                    value={form.data.department_id}
                                    onValueChange={(v) => form.setData('department_id', v)}
                                    options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
                                    placeholder="--"
                                />
                                {form.errors.department_id && <p className="text-[11px] text-destructive">{form.errors.department_id}</p>}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label>Country</Label>
                                <Combobox
                                    value={form.data.country_id}
                                    onValueChange={(v) => {
                                        const c = countries.find((x) => String(x.id) === v);
                                        form.setData('country_id', v);
                                        if (c) form.setData('country_phonecode', String(c.phonecode));
                                    }}
                                    options={countries.map((c) => ({
                                        value: String(c.id),
                                        label: c.nicename,
                                        sublabel: `+${c.phonecode}`,
                                    }))}
                                    placeholder="Select country"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Mobile</Label>
                                <div className="flex gap-1.5">
                                    <Input
                                        inputMode="numeric"
                                        className="w-16 font-mono text-center"
                                        value={form.data.country_phonecode}
                                        maxLength={6}
                                        aria-invalid={Boolean(form.errors.country_phonecode)}
                                        onChange={(e) => form.setData('country_phonecode', e.target.value.replace(/\D/g, ''))}
                                        aria-label="Country phone code"
                                    />
                                    <Input
                                        inputMode="numeric"
                                        className="flex-1"
                                        placeholder="e.g. 3001234567"
                                        maxLength={15}
                                        aria-invalid={Boolean(form.errors.mobile)}
                                        value={form.data.mobile}
                                        onChange={(e) => form.setData('mobile', e.target.value.replace(/\D/g, ''))}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Gender</Label>
                                <Select value={form.data.gender} onValueChange={(v) => form.setData('gender', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="male">Male</SelectItem>
                                        <SelectItem value="female">Female</SelectItem>
                                        <SelectItem value="others">Others</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label required>Joining Date</Label>
                                <DatePicker
                                    value={form.data.joining_date}
                                    invalid={Boolean(form.errors.joining_date)}
                                    onStringChange={(ymd) => form.setData('joining_date', ymd)}
                                    placeholder="Select joining date"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Date of Birth</Label>
                                <DatePicker
                                    value={form.data.date_of_birth}
                                    invalid={Boolean(form.errors.date_of_birth)}
                                    disableFuture
                                    clearable
                                    fromYear={1940}
                                    toYear={new Date().getFullYear()}
                                    onStringChange={(ymd) => form.setData('date_of_birth', ymd)}
                                    placeholder="Select date of birth"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Reporting To</Label>
                                <Combobox
                                    value={form.data.reporting_manager_id}
                                    invalid={Boolean(form.errors.reporting_manager_id)}
                                    onValueChange={(v) => form.setData('reporting_manager_id', v)}
                                    options={managers
                                        .filter((m) => editingUserId === null || m.id !== editingUserId)
                                        .map((m) => ({
                                            value: String(m.id),
                                            label: m.name,
                                            avatar: m.image_url,
                                            initials: m.initials,
                                        }))}
                                    placeholder="--"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Language</Label>
                                <Select value={form.data.locale} onValueChange={(v) => form.setData('locale', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="en">English</SelectItem>
                                        <SelectItem value="ur">Urdu</SelectItem>
                                        <SelectItem value="ar">Arabic</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label>User Role</Label>
                                <Select value={form.data.role} onValueChange={(v) => form.setData('role', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {roles.map((r) => (
                                            <SelectItem key={r.id} value={r.name} className="capitalize">
                                                {r.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {editingId && (
                            <div className="max-w-xs space-y-1.5">
                                <Label>Account Status</Label>
                                <Select value={form.data.status} onValueChange={(v) => form.setData('status', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Address</Label>
                                <Textarea
                                    placeholder="e.g. 132, My Street, Kingston, New York 12401"
                                    value={form.data.address}
                                    onChange={(e) => form.setData('address', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>About</Label>
                                <Textarea
                                    placeholder="Brief bio or role notes..."
                                    value={form.data.about_me}
                                    onChange={(e) => form.setData('about_me', e.target.value)}
                                />
                            </div>
                        </div>
                    </section>

                    {/* SECTION 2: Other Details */}
                    <section className="rounded-md border border-border bg-card p-4 space-y-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
                            Other Details
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="space-y-1.5">
                                <Label className="block">Login Allowed?</Label>
                                {renderYesNo('login_allowed')}
                            </div>

                            <div className="space-y-1.5">
                                <Label className="block">Receive email notifications?</Label>
                                {renderYesNo('email_notifications')}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Hourly Rate</Label>
                                <div className="flex items-center">
                                    <span className="inline-flex h-8 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-xs text-muted-foreground">
                                        Rs
                                    </span>
                                    <Input
                                        inputMode="decimal"
                                        className="rounded-l-none"
                                        placeholder="0.00"
                                        value={form.data.hourly_rate}
                                        onChange={(e) => {
                                            const cleaned = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                                            form.setData('hourly_rate', cleaned);
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Slack Member ID</Label>
                                <div className="flex items-center">
                                    <span className="inline-flex h-8 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-xs text-muted-foreground">
                                        @
                                    </span>
                                    <Input
                                        className="rounded-l-none"
                                        value={form.data.slack_username}
                                        onChange={(e) => form.setData('slack_username', e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label>Skills</Label>
                                <Input
                                    placeholder="Comma-separated skills"
                                    value={form.data.skills}
                                    onChange={(e) => form.setData('skills', e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Employment Type</Label>
                                <Select
                                    value={form.data.employment_type || 'none'}
                                    onValueChange={(v) => form.setData('employment_type', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger><SelectValue placeholder="--" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">--</SelectItem>
                                        <SelectItem value="full_time">Full Time</SelectItem>
                                        <SelectItem value="part_time">Part Time</SelectItem>
                                        <SelectItem value="trainee">Trainee</SelectItem>
                                        <SelectItem value="internship">Internship</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Marital Status</Label>
                                <Select
                                    value={form.data.marital_status}
                                    onValueChange={(v) => form.setData('marital_status', v)}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="unmarried">Single</SelectItem>
                                        <SelectItem value="married">Married</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Extension No</Label>
                                <Input
                                    inputMode="numeric"
                                    maxLength={10}
                                    placeholder="e.g. 104"
                                    aria-invalid={Boolean(form.errors.extension_no)}
                                    value={form.data.extension_no}
                                    onChange={(e) => form.setData('extension_no', e.target.value.replace(/\D/g, ''))}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>CNIC / Passport</Label>
                                <Input
                                    placeholder="CNIC / Passport"
                                    value={form.data.cnic_passport}
                                    onChange={(e) => form.setData('cnic_passport', e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label>Father's / Husband's Name</Label>
                                <Input
                                    placeholder="Father's / Husband's Name"
                                    value={form.data.father_husband_name}
                                    onChange={(e) => form.setData('father_husband_name', e.target.value)}
                                />
                            </div>
                        </div>
                    </section>
                </form>
            </ActionDrawer>

            {/* Full Profile View Drawer */}
            <ActionDrawer
                open={Boolean(detailRow)}
                onOpenChange={(o) => !o && setDetailRow(null)}
                size="lg"
                title={detailRow?.name ?? 'Employee Profile'}
                description={detailRow ? `${detailRow.employee_code} · ${detailRow.designation}` : undefined}
                badge={detailRow ? <Badge variant={detailRow.status === 'active' ? 'success' : 'secondary'}>{detailRow.status}</Badge> : null}
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setDetailRow(null)}>Close</Button>
                        {detailRow && (
                            <Button onClick={() => { const r = detailRow; setDetailRow(null); openEdit(r); }}>
                                <Pencil /> Edit Employee
                            </Button>
                        )}
                    </>
                }
            >
                {detailRow && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-4 rounded-md border border-border bg-card p-4">
                            <Avatar className="h-16 w-16 shrink-0 border-border">
                                {detailRow.image_url && (
                                    <AvatarImage src={detailRow.image_url} alt={detailRow.name} />
                                )}
                                <AvatarFallback className="text-base font-semibold">
                                    {formatInitials(detailRow.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className="text-sm font-semibold text-foreground truncate">
                                        {detailRow.name}
                                    </h4>
                                    <Badge variant={detailRow.status === 'active' ? 'success' : 'secondary'}>
                                        {detailRow.status}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground truncate">
                                    {detailRow.designation} · {detailRow.department}
                                </p>
                                <p className="text-[11px] font-mono text-muted-foreground">
                                    {detailRow.employee_code}{detailRow.email ? ` · ${detailRow.email}` : ''}
                                </p>
                            </div>
                        </div>

                        <Tabs defaultValue="profile" className="w-full min-w-0">
                            <TabsList aria-label="Employee profile sections" className="w-full justify-start">
                                <TabsTrigger value="profile">Profile</TabsTrigger>
                                <TabsTrigger value="documents">
                                    Documents{profileData ? ` (${profileData.documents.length})` : ''}
                                </TabsTrigger>
                                <TabsTrigger value="contacts">
                                    Contacts{profileData ? ` (${profileData.contacts.length})` : ''}
                                </TabsTrigger>
                                <TabsTrigger value="leaves">Leaves</TabsTrigger>
                                <TabsTrigger value="quotas">
                                    Leaves Quota{profileData ? ` (${profileData.quotas.length})` : ''}
                                </TabsTrigger>
                                {(!can || can.manage_permissions) && (
                                    <TabsTrigger value="permissions">Permissions</TabsTrigger>
                                )}
                            </TabsList>

                            <TabsContent value="profile" className="space-y-4">
                                <Card className="divide-y divide-border">
                                    {[
                                        ['Employee ID', detailRow.employee_code],
                                        ['Email', detailRow.email || '—'],
                                        ['Mobile', detailRow.mobile ? `+${detailRow.country_phonecode ?? ''} ${detailRow.mobile}` : '—'],
                                        ['Country', detailRow.country],
                                        ['Department', detailRow.department],
                                        ['Designation', detailRow.designation],
                                        ['Reporting Manager', detailRow.reporting_manager],
                                        ['Role', detailRow.role],
                                        ['Gender', detailRow.gender],
                                        ['Joining Date', detailRow.joining_date || '—'],
                                        ['Date of Birth', detailRow.date_of_birth || '—'],
                                    ].map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-4 px-4 py-2 text-xs">
                                            <span className="text-muted-foreground">{k}</span>
                                            <span className="font-medium text-right">{v}</span>
                                        </div>
                                    ))}
                                </Card>

                                <Card className="divide-y divide-border">
                                    {[
                                        ['Extension No', detailRow.extension_no || '—'],
                                        ['CNIC / Passport', detailRow.cnic_passport || '—'],
                                        ["Father's / Husband's Name", detailRow.father_husband_name || '—'],
                                        ['Employment Type', detailRow.employment_type ? detailRow.employment_type.replace('_', ' ') : '—'],
                                        ['Marital Status', detailRow.marital_status === 'unmarried' ? 'Single' : detailRow.marital_status],
                                        ['Hourly Rate', detailRow.hourly_rate ? `Rs ${detailRow.hourly_rate}` : '—'],
                                        ['Slack Member ID', detailRow.slack_username ? `@${detailRow.slack_username}` : '—'],
                                        ['Skills', detailRow.skills || '—'],
                                        ['Login Allowed', detailRow.login_allowed ? 'Yes' : 'No'],
                                        ['Email Notifications', detailRow.email_notifications ? 'Yes' : 'No'],
                                    ].map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-4 px-4 py-2 text-xs">
                                            <span className="text-muted-foreground">{k}</span>
                                            <span className="font-medium text-right capitalize">{v}</span>
                                        </div>
                                    ))}
                                </Card>
                            </TabsContent>

                            <TabsContent value="documents" className="space-y-3">
                                <form
                                    className="rounded-md border border-border bg-card p-3 space-y-2.5"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (!detailRow) return;
                                        docForm.post(`/employees/${detailRow.id}/documents`, {
                                            forceFormData: true,
                                            onSuccess: () => {
                                                docForm.reset();
                                                loadProfile(detailRow);
                                                toast.success('Document uploaded.');
                                            },
                                            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Upload failed.'),
                                        });
                                    }}
                                >
                                    <Input
                                        placeholder="Document title (e.g. CNIC Copy)"
                                        value={docForm.data.name}
                                        onChange={(e) => docForm.setData('name', e.target.value)}
                                    />
                                    <div className="flex gap-2 items-center">
                                        <Input
                                            type="file"
                                            onChange={(e) => docForm.setData('file', e.target.files?.[0] ?? null)}
                                        />
                                        <Button type="submit" size="sm" disabled={docForm.processing}>Upload</Button>
                                    </div>
                                </form>

                                {profileLoading ? (
                                    <p className="text-xs text-muted-foreground">Loading documents...</p>
                                ) : (profileData?.documents ?? []).length === 0 ? (
                                    <p className="text-xs text-muted-foreground py-4 text-center">No documents uploaded.</p>
                                ) : (
                                    <Card className="divide-y divide-border">
                                        {profileData?.documents.map((doc) => (
                                            <div key={doc.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                    <div className="min-w-0">
                                                        <div className="font-medium truncate">{doc.name}</div>
                                                        <div className="text-[11px] text-muted-foreground truncate">{doc.filename}</div>
                                                    </div>
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-destructive"
                                                    onClick={() => {
                                                        if (!detailRow) return;
                                                        router.delete(`/employees/${detailRow.id}/documents/${doc.id}`, {
                                                            onSuccess: () => {
                                                                loadProfile(detailRow);
                                                                toast.success('Document removed.');
                                                            },
                                                        });
                                                    }}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        ))}
                                    </Card>
                                )}
                            </TabsContent>

                            <TabsContent value="contacts" className="space-y-3">
                                <form
                                    className="rounded-md border border-border bg-card p-3 space-y-2"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (!detailRow) return;
                                        contactForm.post(`/employees/${detailRow.id}/contacts`, {
                                            onSuccess: () => {
                                                contactForm.reset();
                                                loadProfile(detailRow);
                                                toast.success('Emergency contact added.');
                                            },
                                            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to add contact.'),
                                        });
                                    }}
                                >
                                    <div className="grid grid-cols-2 gap-2">
                                        <Input placeholder="Name *" value={contactForm.data.name} onChange={(e) => contactForm.setData('name', e.target.value)} />
                                        <Input placeholder="Relationship *" value={contactForm.data.relationship} onChange={(e) => contactForm.setData('relationship', e.target.value)} />
                                        <Input inputMode="numeric" placeholder="Mobile *" value={contactForm.data.mobile} onChange={(e) => contactForm.setData('mobile', e.target.value.replace(/\D/g, ''))} />
                                        <Input placeholder="Email" value={contactForm.data.email} onChange={(e) => contactForm.setData('email', e.target.value)} />
                                    </div>
                                    <Button type="submit" size="sm" disabled={contactForm.processing}>Add Contact</Button>
                                </form>

                                {(profileData?.contacts ?? []).length === 0 ? (
                                    <p className="text-xs text-muted-foreground py-4 text-center">No emergency contacts added.</p>
                                ) : (
                                    <Card className="divide-y divide-border">
                                        {profileData?.contacts.map((c) => (
                                            <div key={c.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                                                <div>
                                                    <div className="font-medium">{c.name} <span className="text-muted-foreground font-normal">({c.relationship})</span></div>
                                                    <div className="text-[11px] text-muted-foreground">{c.mobile}{c.email ? ` · ${c.email}` : ''}</div>
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-destructive"
                                                    onClick={() => {
                                                        if (!detailRow) return;
                                                        router.delete(`/employees/${detailRow.id}/contacts/${c.id}`, {
                                                            onSuccess: () => {
                                                                loadProfile(detailRow);
                                                                toast.success('Contact removed.');
                                                            },
                                                        });
                                                    }}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        ))}
                                    </Card>
                                )}
                            </TabsContent>

                            <TabsContent value="leaves" className="space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {(profileData?.quotas ?? [])
                                        .filter((q) => q.show_counter_on_create)
                                        .map((q) => (
                                            <Card key={q.leave_type_id} className="p-3">
                                                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: q.color }} />
                                                    <span className="truncate">{q.name}</span>
                                                </div>
                                                <div className="mt-1 flex items-baseline justify-between">
                                                    <span className="text-base font-bold tabular-nums">{q.remaining}</span>
                                                    <span className="text-[10px] text-muted-foreground">{q.used}/{q.allocated}</span>
                                                </div>
                                            </Card>
                                        ))}
                                </div>

                                {(profileData?.recent_leaves ?? []).length === 0 ? (
                                    <p className="text-xs text-muted-foreground py-4 text-center">No leave history.</p>
                                ) : (
                                    <Card className="divide-y divide-border">
                                        {profileData?.recent_leaves.map((l) => (
                                            <div key={l.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                                                <div>
                                                    <span className="font-medium">{l.type}</span>
                                                    <span className="ml-2 text-[11px] text-muted-foreground">{l.date} · {l.duration}</span>
                                                </div>
                                                <Badge variant={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'} className="capitalize">
                                                    {l.status}
                                                </Badge>
                                            </div>
                                        ))}
                                    </Card>
                                )}
                            </TabsContent>

                            <TabsContent value="quotas" className="space-y-3">
                                <EmployeeLeaveQuotasPanel
                                    employeeId={detailRow.id}
                                    quotas={profileData?.quotas ?? []}
                                    canUpdate={Boolean(profileData?.can_update_quotas ?? can?.update_leaves_quota)}
                                    compact
                                    onUpdated={() => loadProfile(detailRow)}
                                />
                            </TabsContent>

                            <TabsContent value="permissions" className="space-y-3">
                                <EmployeePermissionsPanel employeeId={detailRow.id} />
                            </TabsContent>
                        </Tabs>
                    </div>
                )}
            </ActionDrawer>
        </AppLayout>
    );
}

function EmployeePermissionsPanel({ employeeId }: { employeeId: number }) {
    const [modules, setModules] = useState<PermissionModuleRow[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);
    const [customised, setCustomised] = useState(false);
    const [roleLabel, setRoleLabel] = useState('Employee');
    const [loading, setLoading] = useState(true);
    const [savingPermId, setSavingPermId] = useState<number | null>(null);
    const [resetting, setResetting] = useState(false);

    const fetchPermissions = () => {
        setLoading(true);
        fetch(`/employees/${employeeId}/permissions`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then((d) => {
                setModules(d.modules ?? []);
                setIsAdmin(Boolean(d.is_admin));
                setCustomised(Boolean(d.customised_permissions));
                setRoleLabel(d.role_label ?? 'Employee');
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchPermissions();
    }, [employeeId]);

    const handleScopeChange = (perm: PermissionSlotItem, newScope: ScopeValue) => {
        setSavingPermId(perm.id);
        router.post(
            `/employees/${employeeId}/permissions`,
            { permission_id: perm.id, scope: newScope },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Updated "${perm.display_name}" to ${newScope.toUpperCase()}.`);
                    fetchPermissions();
                },
                onError: () => toast.error('Failed to update permission.'),
                onFinish: () => setSavingPermId(null),
            },
        );
    };

    const handleReset = () => {
        setResetting(true);
        router.post(
            `/employees/${employeeId}/permissions/reset`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Permissions reset to role defaults.');
                    fetchPermissions();
                },
                onFinish: () => setResetting(false),
            },
        );
    };

    if (loading) {
        return <p className="text-xs text-muted-foreground">Loading permissions...</p>;
    }

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                    Role: <strong className="text-foreground">{roleLabel}</strong>
                </span>
                <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                    <Link href={`/employees/${employeeId}?tab=permissions`}>
                        <ExternalLink className="mr-1.5 h-3 w-3" />
                        Open Full-Page Matrix
                    </Link>
                </Button>
            </div>

            {customised && !isAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                    <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        Custom overrides active
                    </span>
                    <Button variant="outline" size="sm" className="h-7 text-xs bg-background" disabled={resetting} onClick={handleReset}>
                        <RotateCcw className="mr-1 h-3 w-3" />
                        Reset Permissions
                    </Button>
                </div>
            )}

            {isAdmin ? (
                <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>Admin permissions cannot be changed.</span>
                </div>
            ) : (
                <PermissionMatrixTable
                    modules={modules}
                    savingPermId={savingPermId}
                    compact
                    onChangeScope={handleScopeChange}
                />
            )}
        </div>
    );
}
