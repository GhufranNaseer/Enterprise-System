import { useEffect, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Calendar, Check, Download, List, MoreHorizontal, Pencil, Plus, Search, Trash2, UserCheck, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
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

interface LeaveRow {
    id: number;
    user_id: number;
    employee: string;
    employee_code: string;
    department: string;
    leave_type_id: number;
    leave_type: string;
    leave_color: string;
    paid: boolean;
    duration: string;
    half_day_type: string | null;
    leave_date: string;
    leave_date_label: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    approve_reason: string | null;
    reject_reason: string | null;
    approver: string;
    group_token?: string | null;
}

interface CalendarLeave {
    id: number;
    user_id: number;
    employee: string;
    leave_type: string;
    leave_color: string;
    leave_date: string;
    duration: string;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
}

interface QuotaCard {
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
    view?: 'list' | 'personal' | 'calendar';
    month?: number;
    year?: number;
    calendarLeaves?: CalendarLeave[];
    leaves: {
        data: LeaveRow[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    stats: { total: number; approved: number; pending: number; rejected: number };
    filters: {
        search: string;
        status: string;
        leave_type_id: string;
        employee_id: string;
        start_date: string;
        end_date: string;
        reporting_team: boolean;
        per_page: number;
    };
    employees: Array<{ id: number; name: string; code: string; image_url: string | null; initials: string }>;
    leaveTypes: Array<{ id: number; name: string; color: string; paid: boolean; show_counter_on_create: boolean }>;
    can?: {
        view_scope: string;
        add: boolean;
        edit_scope: string;
        delete_scope: string;
        approve: boolean;
        delete_approved: boolean;
    };
}

export default function LeavesIndex({
    view = 'list',
    month = new Date().getMonth() + 1,
    year = new Date().getFullYear(),
    calendarLeaves = [],
    leaves,
    stats,
    filters,
    employees,
    leaveTypes,
    can,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [createOpen, setCreateOpen] = useState(false);
    const [quotas, setQuotas] = useState<QuotaCard[]>([]);
    const [loadingQuotas, setLoadingQuotas] = useState(false);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    const [approveRow, setApproveRow] = useState<LeaveRow | null>(null);
    const [editRow, setEditRow] = useState<LeaveRow | null>(null);
    const [rejectRow, setRejectRow] = useState<LeaveRow | null>(null);
    const [deleteRow, setDeleteRow] = useState<LeaveRow | null>(null);
    const [decisionNote, setDecisionNote] = useState('');

    const editForm = useForm({
        leave_type_id: '',
        leave_date: '',
        status: 'pending',
        reason: '',
        reject_reason: '',
    });

    const openEditLeave = (row: LeaveRow) => {
        setEditRow(row);
        editForm.setData({
            leave_type_id: String(row.leave_type_id),
            leave_date: row.leave_date,
            status: row.status,
            reason: row.reason,
            reject_reason: row.reject_reason ?? '',
        });
    };

    const form = useForm({
        user_id: '',
        leave_type_id: '',
        duration: 'single',
        leave_date: new Date().toISOString().slice(0, 10),
        multi_start_date: new Date().toISOString().slice(0, 10),
        multi_end_date: new Date().toISOString().slice(0, 10),
        status: 'pending',
        reason: '',
    });

    // Fetch live user-wise quotas respecting `show_counter_on_create`
    useEffect(() => {
        if (!createOpen || !form.data.user_id) {
            setQuotas([]);
            return;
        }
        setLoadingQuotas(true);
        fetch(`/leaves/quotas/${form.data.user_id}?date=${form.data.leave_date}`)
            .then((r) => r.json())
            .then((d) => setQuotas(d.quotas ?? []))
            .catch(() => setQuotas([]))
            .finally(() => setLoadingQuotas(false));
    }, [createOpen, form.data.user_id, form.data.leave_date]);

    const applyFilter = (patch: Partial<typeof filters> & { view?: string; month?: number; year?: number }) => {
        router.get(
            '/leaves',
            { view, month, year, ...filters, search, ...patch },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const toggleSelect = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const runBulkAction = (action: 'approve' | 'reject' | 'delete') => {
        if (selectedIds.length === 0) return;
        router.post(
            '/leaves/bulk-action',
            { ids: selectedIds, action },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    toast.success(`Bulk ${action} completed.`);
                },
            },
        );
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/leaves', {
            onSuccess: () => {
                setCreateOpen(false);
                form.reset();
                toast.success('Leave request submitted.');
            },
            onError: (errs) => {
                const list = Object.values(errs);
                if (list.length > 0) {
                    toast.error(list.length === 1 ? list[0] : `Please fix ${list.length} errors before submitting.`);
                }
            },
        });
    };

    // Only show cards where `show_counter_on_create` is TRUE (exact legacy Worksuite requirement!)
    const visibleQuotaCards = quotas.filter((q) => q.show_counter_on_create);

    const statusVariant = (s: string) =>
        s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'warning';

    return (
        <AppLayout>
            <Head title="Leaves" />

            <PageHeader
                title="Leaves"
                description="Manage employee leave requests, approvals, balances, and restrictions."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Leaves' },
                ]}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <a href={`/leaves/export?status=${filters.status}&start_date=${filters.start_date}&end_date=${filters.end_date}`} download>
                                <Download /> Export CSV
                            </a>
                        </Button>
                        <Button
                            onClick={() => {
                                form.clearErrors();
                                setCreateOpen(true);
                            }}
                        >
                            <Plus /> Apply Leave
                        </Button>
                    </>
                }
            />

            <div className="space-y-4">
                <KpiStrip
                    metrics={[
                        { label: 'Total Leaves', value: stats.total.toLocaleString(), tone: 'neutral' },
                        { label: 'Approved', value: stats.approved.toLocaleString(), tone: 'success' },
                        { label: 'Pending Review', value: stats.pending.toLocaleString(), tone: 'warning' },
                        { label: 'Rejected', value: stats.rejected.toLocaleString(), tone: 'danger' },
                    ]}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
                        <button
                            type="button"
                            onClick={() => applyFilter({ view: 'list' })}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                view === 'list' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <List className="h-3.5 w-3.5" />
                            All Leaves
                        </button>
                        <button
                            type="button"
                            onClick={() => applyFilter({ view: 'personal' })}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                view === 'personal' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <UserCheck className="h-3.5 w-3.5" />
                            My Leaves
                        </button>
                        <button
                            type="button"
                            onClick={() => applyFilter({ view: 'calendar' })}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                view === 'calendar' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <Calendar className="h-3.5 w-3.5" />
                            Calendar View
                        </button>
                    </div>

                    {selectedIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs">
                            <span className="font-medium">{selectedIds.length} selected</span>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => runBulkAction('approve')}>
                                <Check className="mr-1 h-3 w-3" /> Approve
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => runBulkAction('reject')}>
                                <X className="mr-1 h-3 w-3" /> Reject
                            </Button>
                            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => runBulkAction('delete')}>
                                <Trash2 className="mr-1 h-3 w-3" /> Delete
                            </Button>
                        </div>
                    )}
                </div>

                {view === 'calendar' && (
                    <Card className="p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold">
                                {new Date(year, month - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' })}
                            </h3>
                            <div className="flex gap-1.5">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const prev = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
                                        applyFilter({ view: 'calendar', ...prev });
                                    }}
                                >
                                    Prev
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const next = month === 12 ? { month: 1, year: year + 1 } : { month: month + 1, year };
                                        applyFilter({ view: 'calendar', ...next });
                                    }}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                        <div className="grid grid-cols-7 gap-1.5 text-xs">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                                <div key={d} className="py-1 text-center font-semibold text-muted-foreground">
                                    {d}
                                </div>
                            ))}
                            {Array.from({ length: new Date(year, month - 1, 1).getDay() }).map((_, i) => (
                                <div key={`empty-${i}`} className="min-h-[72px] rounded bg-muted/30 p-1" />
                            ))}
                            {Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => i + 1).map((day) => {
                                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                const dayItems = calendarLeaves.filter((l) => l.leave_date === dateStr);
                                return (
                                    <div key={day} className="min-h-[72px] rounded border border-border bg-background p-1.5">
                                        <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{day}</div>
                                        <div className="space-y-1">
                                            {dayItems.slice(0, 3).map((item) => (
                                                <div
                                                    key={item.id}
                                                    title={`${item.employee} — ${item.leave_type} (${item.status})`}
                                                    className="truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                                                    style={{ backgroundColor: item.leave_color || '#2563eb' }}
                                                >
                                                    {item.employee}
                                                </div>
                                            ))}
                                            {dayItems.length > 3 && (
                                                <div className="text-[10px] text-muted-foreground">+{dayItems.length - 3} more</div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                )}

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
                            placeholder="Search employee or reason..."
                            className="pl-8"
                        />
                    </form>

                    <Select value={filters.status} onValueChange={(v) => applyFilter({ status: v })}>
                        <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select value={filters.leave_type_id} onValueChange={(v) => applyFilter({ leave_type_id: v })}>
                        <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Leave Types</SelectItem>
                            {leaveTypes.map((lt) => (
                                <SelectItem key={lt.id} value={String(lt.id)}>{lt.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <div className="w-36">
                        <DatePicker
                            value={filters.start_date}
                            clearable
                            placeholder="From date"
                            onStringChange={(ymd) => applyFilter({ start_date: ymd })}
                        />
                    </div>

                    <div className="w-36">
                        <DatePicker
                            value={filters.end_date}
                            clearable
                            placeholder="To date"
                            onStringChange={(ymd) => applyFilter({ end_date: ymd })}
                        />
                    </div>

                    <Button
                        type="button"
                        variant={filters.reporting_team ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => applyFilter({ reporting_team: !filters.reporting_team })}
                    >
                        <Users className="h-3.5 w-3.5" />
                        Reporting Team
                    </Button>
                </div>

                {leaves.data.length === 0 ? (
                    <EmptyState
                        title="No leaves matched"
                        description="Try clearing filters."
                        actionLabel="Reset"
                        onAction={() => {
                            setSearch('');
                            router.get('/leaves');
                        }}
                    />
                ) : (
                    <Card className="overflow-hidden">
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                        <th className="px-4 py-2.5">Employee</th>
                                        <th className="px-4 py-2.5">Leave Type</th>
                                        <th className="px-4 py-2.5">Date</th>
                                        <th className="px-4 py-2.5">Duration</th>
                                        <th className="px-4 py-2.5">Reason</th>
                                        <th className="px-4 py-2.5">Status</th>
                                        <th className="px-4 py-2.5 text-right w-14">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {leaves.data.map((row) => (
                                        <tr key={row.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5">
                                                <div className="font-medium text-foreground">{row.employee}</div>
                                                <div className="text-[11px] text-muted-foreground">{row.department}</div>
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <span className="inline-flex items-center gap-1.5 font-medium">
                                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: row.leave_color }} />
                                                    {row.leave_type}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 tabular-nums text-muted-foreground whitespace-nowrap">
                                                {row.leave_date_label}
                                            </td>
                                            <td className="px-4 py-2.5 capitalize text-muted-foreground">{row.duration}</td>
                                            <td className="px-4 py-2.5 text-muted-foreground max-w-[220px] truncate">
                                                {row.reason || '—'}
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <Badge variant={statusVariant(row.status)} className="capitalize">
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
                                                        {row.status === 'pending' && (
                                                            <>
                                                                {(!can || can.edit_scope !== 'none') && (
                                                                    <DropdownMenuItem onSelect={() => openEditLeave(row)}>
                                                                        <Pencil /> Edit
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {(!can || can.approve) && (
                                                                    <>
                                                                        <DropdownMenuItem
                                                                            onSelect={() => {
                                                                                setDecisionNote('');
                                                                                setApproveRow(row);
                                                                            }}
                                                                            className="text-emerald-600 focus:text-emerald-600"
                                                                        >
                                                                            <Check /> Approve
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem
                                                                            onSelect={() => {
                                                                                setDecisionNote('');
                                                                                setRejectRow(row);
                                                                            }}
                                                                            className="text-amber-600 focus:text-amber-600"
                                                                        >
                                                                            <X /> Reject
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                                <DropdownMenuSeparator />
                                                            </>
                                                        )}
                                                        {(row.status === 'pending'
                                                            ? (!can || can.delete_scope !== 'none')
                                                            : (!can || can.delete_approved)) && (
                                                            <DropdownMenuItem
                                                                onSelect={() => setDeleteRow(row)}
                                                                className="text-destructive focus:text-destructive"
                                                            >
                                                                <Trash2 /> Delete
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

                        {/* Mobile cards */}
                        <div className="md:hidden divide-y divide-border">
                            {leaves.data.map((row) => (
                                <div key={row.id} className="p-3.5 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="text-xs font-semibold text-foreground">{row.employee}</div>
                                            <div className="text-[11px] text-muted-foreground">
                                                {row.leave_type} · {row.leave_date_label}
                                            </div>
                                        </div>
                                        <Badge variant={statusVariant(row.status)} className="capitalize">{row.status}</Badge>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground line-clamp-2">{row.reason}</p>
                                </div>
                            ))}
                        </div>

                        <TablePagination
                            currentPage={leaves.current_page}
                            lastPage={leaves.last_page}
                            total={leaves.total}
                            perPage={filters.per_page}
                            prevPageUrl={leaves.prev_page_url}
                            nextPageUrl={leaves.next_page_url}
                            label="leaves"
                            onPerPageChange={(size) => applyFilter({ per_page: size })}
                        />
                    </Card>
                )}
            </div>

            {/* Apply Leave Slide-Over Drawer */}
            <ActionDrawer
                open={createOpen}
                onOpenChange={setCreateOpen}
                title="Apply / Assign Leave"
                description="Select an employee to view eligible leave types and balances."
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                        <Button type="submit" form="leave-create-form" disabled={form.processing}>
                            {form.processing ? 'Submitting...' : 'Submit Leave'}
                        </Button>
                    </>
                }
            >
                <form id="leave-create-form" onSubmit={submitCreate} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Employee</Label>
                            <Combobox
                                value={form.data.user_id}
                                invalid={Boolean(form.errors.user_id)}
                                onValueChange={(v) => {
                                    form.setData('user_id', v);
                                    form.setData('leave_type_id', '');
                                }}
                                options={employees.map((e) => ({
                                    value: String(e.id),
                                    label: e.name,
                                    sublabel: e.code,
                                    avatar: e.image_url,
                                    initials: e.initials,
                                }))}
                                placeholder="Choose employee..."
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label required>Leave Type</Label>
                            <Combobox
                                value={form.data.leave_type_id}
                                onValueChange={(v) => form.setData('leave_type_id', v)}
                                options={(quotas.length > 0 ? quotas : leaveTypes.map((lt) => ({
                                    leave_type_id: lt.id,
                                    name: lt.name,
                                    show_counter_on_create: lt.show_counter_on_create,
                                    remaining: null,
                                }))).map((lt) => ({
                                    value: String(lt.leave_type_id),
                                    label: lt.name,
                                    sublabel: lt.show_counter_on_create && lt.remaining !== null
                                        ? `${lt.remaining} days left`
                                        : undefined,
                                }))}
                                placeholder="Choose leave type..."
                            />
                            {form.errors.leave_type_id && <p className="text-[11px] text-destructive">{form.errors.leave_type_id}</p>}
                        </div>
                    </div>

                    {/* User-wise Quota Cards (strictly respects show_counter_on_create) */}
                    {loadingQuotas && (
                        <p className="text-[11px] text-muted-foreground">Loading employee quotas...</p>
                    )}
                    {!loadingQuotas && visibleQuotaCards.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {visibleQuotaCards.map((q) => {
                                const selected = String(q.leave_type_id) === form.data.leave_type_id;
                                return (
                                    <button
                                        key={q.leave_type_id}
                                        type="button"
                                        onClick={() => form.setData('leave_type_id', String(q.leave_type_id))}
                                        className={`rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                                            selected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: q.color }} />
                                            <span className="truncate">{q.name}</span>
                                        </div>
                                        <div className="mt-1 flex items-baseline justify-between">
                                            <span className="text-base font-bold tabular-nums">{q.remaining}</span>
                                            <span className="text-[10px] text-muted-foreground">{q.used}/{q.allocated} used</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label>Duration</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {[
                                { value: 'single', label: 'Single' },
                                { value: 'multiple', label: 'Multiple' },
                                { value: 'first_half', label: 'First Half' },
                                { value: 'second_half', label: 'Second Half' },
                            ].map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => form.setData('duration', opt.value)}
                                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                        form.data.duration === opt.value
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-border bg-card text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {form.data.duration === 'multiple' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label required>Start Date</Label>
                                <DatePicker
                                    value={form.data.multi_start_date}
                                    invalid={Boolean(form.errors.multi_start_date)}
                                    onStringChange={(ymd) => form.setData('multi_start_date', ymd)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label required>End Date</Label>
                                <DatePicker
                                    value={form.data.multi_end_date}
                                    invalid={Boolean(form.errors.multi_end_date)}
                                    onStringChange={(ymd) => form.setData('multi_end_date', ymd)}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Label required>Leave Date</Label>
                            <DatePicker
                                value={form.data.leave_date}
                                invalid={Boolean(form.errors.leave_date)}
                                onStringChange={(ymd) => form.setData('leave_date', ymd)}
                            />
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label required>Reason</Label>
                        <Textarea
                            value={form.data.reason}
                            onChange={(e) => form.setData('reason', e.target.value)}
                            placeholder="Enter reason for leave..."
                        />
                        {form.errors.reason && <p className="text-[11px] text-destructive">{form.errors.reason}</p>}
                    </div>
                </form>
            </ActionDrawer>

            {/* Edit Leave Drawer */}
            <ActionDrawer
                open={Boolean(editRow)}
                onOpenChange={(o) => !o && setEditRow(null)}
                title={`Edit Leave — ${editRow?.employee ?? ''}`}
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setEditRow(null)}>Cancel</Button>
                        <Button
                            disabled={editForm.processing}
                            onClick={() => {
                                if (!editRow) return;
                                editForm.put(`/leaves/${editRow.id}`, {
                                    onSuccess: () => {
                                        setEditRow(null);
                                        toast.success('Leave updated.');
                                    },
                                    onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update leave.'),
                                });
                            }}
                        >
                            Save Changes
                        </Button>
                    </>
                }
            >
                <div className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Leave Type</Label>
                        <Select value={editForm.data.leave_type_id} onValueChange={(v) => editForm.setData('leave_type_id', v)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {leaveTypes.map((lt) => (
                                    <SelectItem key={lt.id} value={String(lt.id)}>{lt.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Date</Label>
                        <DatePicker value={editForm.data.leave_date} onStringChange={(ymd) => editForm.setData('leave_date', ymd)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Status</Label>
                        <Select value={editForm.data.status} onValueChange={(v) => editForm.setData('status', v)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="approved">Approved</SelectItem>
                                <SelectItem value="rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Reason</Label>
                        <Textarea value={editForm.data.reason} onChange={(e) => editForm.setData('reason', e.target.value)} />
                    </div>
                    {editForm.data.status === 'rejected' && (
                        <div className="space-y-1.5">
                            <Label>Rejection Reason</Label>
                            <Textarea value={editForm.data.reject_reason} onChange={(e) => editForm.setData('reject_reason', e.target.value)} />
                        </div>
                    )}
                </div>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(approveRow)}
                onOpenChange={(o) => !o && setApproveRow(null)}
                title={`Approve leave for ${approveRow?.employee ?? ''}?`}
                description={`${approveRow?.leave_type ?? ''} on ${approveRow?.leave_date_label ?? ''}`}
                confirmLabel="Approve"
                variant="success"
                onConfirm={() => {
                    if (!approveRow) return;
                    router.post(`/leaves/${approveRow.id}/approve`, { reason: decisionNote }, {
                        onSuccess: () => toast.success('Leave approved.'),
                    });
                }}
            >
                <Textarea
                    placeholder="Optional approval note..."
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                />
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(rejectRow)}
                onOpenChange={(o) => !o && setRejectRow(null)}
                title={`Reject leave for ${rejectRow?.employee ?? ''}?`}
                description={`${rejectRow?.leave_type ?? ''} on ${rejectRow?.leave_date_label ?? ''}`}
                confirmLabel="Reject"
                variant="destructive"
                onConfirm={() => {
                    if (!rejectRow) return;
                    router.post(`/leaves/${rejectRow.id}/reject`, { reason: decisionNote }, {
                        onSuccess: () => toast.warning('Leave rejected.'),
                    });
                }}
            >
                <Textarea
                    placeholder="Optional rejection reason..."
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                />
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(deleteRow)}
                onOpenChange={(o) => !o && setDeleteRow(null)}
                title="Delete leave record?"
                description={`Remove ${deleteRow?.employee ?? ''}'s leave on ${deleteRow?.leave_date_label ?? ''}?`}
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleteRow) return;
                    router.delete(`/leaves/${deleteRow.id}`, {
                        onSuccess: () => toast.error('Leave deleted.'),
                    });
                }}
            />
        </AppLayout>
    );
}
