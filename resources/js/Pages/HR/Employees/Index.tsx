import { Head, router, usePage } from '@inertiajs/react';
import { Download, Mail, Plus, Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { EmptyState } from '@/components/erp/EmptyState';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { PageHeader } from '@/components/erp/PageHeader';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AppLayout } from '@/Layouts/AppLayout';
import type { SharedProps } from '@/types';
import { EmployeeDirectoryTable } from './components/EmployeeDirectoryTable';
import { EmployeeFormDrawer } from './components/EmployeeFormDrawer';
import { EmployeeImportDrawer } from './components/EmployeeImportDrawer';
import { EmployeeQuickDrawer } from './components/EmployeeQuickDrawer';
import type { EmployeeRow, EmployeesIndexProps } from './types';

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
}: EmployeesIndexProps) {
    const authUser = usePage<SharedProps>().props.auth.user;
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [editingRow, setEditingRow] = useState<EmployeeRow | null>(null);
    const [detailRow, setDetailRow] = useState<EmployeeRow | null>(null);
    const [deactivatingRow, setDeactivatingRow] = useState<EmployeeRow | null>(null);
    const [inviteOpen, setInviteOpen] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteName, setInviteName] = useState('');
    const [inviteMessage, setInviteMessage] = useState('');

    const applyFilter = (patch: Partial<typeof filters>) => {
        router.get(
            '/employees',
            { ...filters, search, ...patch },
            { preserveState: true, preserveScroll: true, replace: true, only: ['employees', 'stats', 'filters'] },
        );
    };

    const exportParams = new URLSearchParams({
        status: filters.status,
        department_id: filters.department_id,
        ...(filters.search ? { search: filters.search } : {}),
    }).toString();

    return (
        <AppLayout>
            <Head title="Employees" />

            <PageHeader
                title="Employees"
                description="Manage employee profiles, organizational hierarchy, probation/notice lifecycle dates, and module permissions."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Employees' },
                ]}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {(!can || can.add) && (
                            <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
                                <Mail className="mr-1.5 h-3.5 w-3.5" /> Invite
                            </Button>
                        )}
                        {(!can || can.add) && (
                            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                                <Upload className="mr-1.5 h-3.5 w-3.5" /> Import CSV
                            </Button>
                        )}
                        <Button variant="outline" size="sm" asChild>
                            <a href={`/employees/export?${exportParams}`} download>
                                <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
                            </a>
                        </Button>
                        {(!can || can.add) && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setEditingRow(null);
                                    setDrawerOpen(true);
                                }}
                            >
                                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Employee
                            </Button>
                        )}
                    </div>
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
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, ID, CNIC, ext..."
                            className="pl-8"
                        />
                    </form>

                    <div className="w-48">
                        <Combobox
                            value={filters.department_id}
                            onValueChange={(v) => applyFilter({ department_id: v || 'all' })}
                            options={[
                                { value: 'all', label: 'All Departments' },
                                ...departments.map((d) => ({
                                    value: String(d.id),
                                    label: d.name,
                                })),
                            ]}
                            placeholder="All Departments"
                            searchPlaceholder="Search department..."
                        />
                    </div>

                    <Select value={filters.status} onValueChange={(v) => applyFilter({ status: v })}>
                        <SelectTrigger className="w-32">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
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
                                router.get('/employees', { status: 'active' }, { preserveScroll: true, only: ['employees', 'stats', 'filters'] });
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
                    <EmployeeDirectoryTable
                        employees={employees}
                        roles={roles}
                        perPage={filters.per_page}
                        authUserId={authUser?.id}
                        can={can}
                        onQuickView={setDetailRow}
                        onEdit={(row) => {
                            setEditingRow(row);
                            setDrawerOpen(true);
                        }}
                        onDeactivate={setDeactivatingRow}
                        onPerPageChange={(size) => applyFilter({ per_page: size })}
                    />
                )}
            </div>

            <EmployeeFormDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                editingRow={editingRow}
                nextEmployeeCode={nextEmployeeCode}
                departments={departments}
                designations={designations}
                managers={managers}
                countries={countries}
                roles={roles}
            />

            <EmployeeImportDrawer open={importOpen} onOpenChange={setImportOpen} />

            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Invite Member</DialogTitle>
                    </DialogHeader>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            router.post(
                                '/employees/invite',
                                { email: inviteEmail, name: inviteName, message: inviteMessage },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        toast.success('Invitation sent.');
                                        setInviteOpen(false);
                                        setInviteEmail('');
                                        setInviteName('');
                                        setInviteMessage('');
                                    },
                                    onError: () => toast.error('Failed to send invitation.'),
                                },
                            );
                        }}
                        className="space-y-3"
                    >
                        <div className="space-y-1">
                            <Label>Email *</Label>
                            <Input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@badarexpo.com" />
                        </div>
                        <div className="space-y-1">
                            <Label>Name (optional)</Label>
                            <Input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Full name" />
                        </div>
                        <div className="space-y-1">
                            <Label>Message (optional)</Label>
                            <Textarea rows={2} value={inviteMessage} onChange={(e) => setInviteMessage(e.target.value)} placeholder="Welcome to Badar Expo ERP..." />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                            <Button type="submit">Send Invite</Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            <EmployeeQuickDrawer
                row={detailRow}
                onClose={() => setDetailRow(null)}
                onEdit={(row) => {
                    setEditingRow(row);
                    setDrawerOpen(true);
                }}
                canManagePermissions={Boolean(!can || can.manage_permissions)}
                canUpdateQuotas={Boolean(can?.update_leaves_quota)}
            />

            <ConfirmDialog
                open={Boolean(deactivatingRow)}
                onOpenChange={(o) => !o && setDeactivatingRow(null)}
                title={`Deactivate "${deactivatingRow?.name ?? ''}"?`}
                description="Marks the employee account as inactive, disables login access, and records today as their exit date while preserving historical attendance and leave records."
                confirmLabel="Deactivate Employee"
                variant="destructive"
                onConfirm={() => {
                    if (!deactivatingRow) return;
                    router.delete(`/employees/${deactivatingRow.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success('Employee marked inactive.');
                            setDeactivatingRow(null);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
