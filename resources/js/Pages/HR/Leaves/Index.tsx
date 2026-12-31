import { useEffect, useId, useMemo, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Calendar,
    Check,
    Clock,
    Download,
    ExternalLink,
    Eye,
    FileText,
    Layers,
    List,
    MoreHorizontal,
    Paperclip,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Settings2,
    ShieldCheck,
    Trash2,
    Upload,
    UserCheck,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import type { SharedProps } from '@/types';

interface AttachmentItem {
    id: number;
    filename: string;
    size: string;
    url: string | null;
    download_url: string;
}

interface LeaveRow {
    id: number;
    user_id: number;
    employee_profile_id: number | null;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    employee_code: string;
    department: string;
    designation: string;
    is_self: boolean;
    is_direct_report: boolean;
    leave_type_id: number;
    leave_type: string;
    leave_badge_code?: string | null;
    leave_color: string;
    paid: boolean;
    duration: string;
    half_day_type: string | null;
    is_multiple: boolean;
    multiple_count: number;
    pending_in_group: number;
    leave_date: string;
    leave_date_label: string;
    end_date_label: string | null;
    weekday: string;
    date_tag: 'Today' | 'Tomorrow' | null;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    manager_status_permission: string | null;
    approve_reason: string | null;
    reject_reason: string | null;
    approver: string;
    approver_profile_id: number | null;
    approver_image: string | null;
    approver_initials: string;
    approver_designation: string | null;
    approved_at_label: string | null;
    group_token: string | null;
    attachments: AttachmentItem[];
    can_approve: boolean;
    can_pre_approve: boolean;
    can_reject: boolean;
    can_edit: boolean;
    can_delete: boolean;
}

interface RelatedLeaveItem {
    id: number;
    employee: string;
    employee_image: string | null;
    employee_initials: string;
    leave_type: string;
    leave_color: string;
    paid: boolean;
    leave_date: string;
    leave_date_label: string;
    weekday: string;
    duration: string;
    status: 'pending' | 'approved' | 'rejected';
    manager_status_permission: string | null;
    reason: string;
    approve_reason: string | null;
    reject_reason: string | null;
    approver: string;
    attachments: AttachmentItem[];
    can_approve: boolean;
    can_pre_approve: boolean;
    can_reject: boolean;
    can_delete: boolean;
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
    group_token?: string | null;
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

type SortKey = 'employee' | 'leave_date' | 'duration' | 'status' | 'approved_by' | 'leave_type' | 'paid';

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
    personalQuotas?: QuotaCard[];
    holidayDates?: string[];
    reportingTeamCount?: number;
    reportingPermission?: string;
    filters: {
        search: string;
        status: string;
        leave_type_id: string;
        employee_id: string;
        start_date: string;
        end_date: string;
        reporting_team: boolean;
        sort?: SortKey;
        dir?: 'asc' | 'desc';
        per_page: number;
    };
    employees: Array<{
        id: number;
        name: string;
        code: string;
        designation?: string;
        image_url: string | null;
        initials: string;
    }>;
    leaveTypes: Array<{
        id: number;
        name: string;
        badge_code?: string | null;
        color: string;
        paid: boolean;
        monthly_limit?: number;
        show_counter_on_create: boolean;
    }>;
    can?: {
        view_scope: string;
        add: boolean;
        can_assign_others?: boolean;
        edit_scope: string;
        delete_scope: string;
        approve: boolean;
        delete_approved: boolean;
        manage_leave_settings?: boolean;
    };
}

function toYmd(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export default function LeavesIndex({
    view = 'list',
    month = new Date().getMonth() + 1,
    year = new Date().getFullYear(),
    calendarLeaves = [],
    leaves,
    stats,
    personalQuotas = [],
    holidayDates = [],
    reportingTeamCount = 0,
    reportingPermission = 'approved',
    filters,
    employees,
    leaveTypes,
    can,
}: Props) {
    const { auth } = usePage<SharedProps>().props;
    const authUserId = auth?.user?.id ? String(auth.user.id) : '';
    const canAssignOthers = can ? Boolean(can.can_assign_others) : true;
    const canAddLeave = can ? Boolean(can.add) : true;

    const captionId = useId();
    const [search, setSearch] = useState(filters.search);
    const [createOpen, setCreateOpen] = useState(false);
    const [quotas, setQuotas] = useState<QuotaCard[]>([]);
    const [loadingQuotas, setLoadingQuotas] = useState(false);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    // Detail & Related Multi-Day Drawer state
    const [detailRow, setDetailRow] = useState<LeaveRow | null>(null);
    const [relatedItems, setRelatedItems] = useState<RelatedLeaveItem[]>([]);
    const [relatedPendingCount, setRelatedPendingCount] = useState(0);
    const [loadingRelated, setLoadingRelated] = useState(false);

    // Edit & Decision Modals state
    const [editRow, setEditRow] = useState<LeaveRow | null>(null);
    const [editUploads, setEditUploads] = useState<File[]>([]);
    const [editSubmitting, setEditSubmitting] = useState(false);

    const [approveTarget, setApproveTarget] = useState<{ id: number; employee: string; summary: string; scope: 'group' | 'single' } | null>(null);
    const [rejectTarget, setRejectTarget] = useState<{ id: number; employee: string; summary: string; scope: 'group' | 'single' } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{ id: number; employee: string; summary: string; scope: 'group' | 'single' } | null>(null);
    const [decisionNote, setDecisionNote] = useState('');

    const sortCol: SortKey = filters.sort ?? 'leave_date';
    const sortDir: 'asc' | 'desc' = filters.dir ?? 'desc';

    const todayStr = useMemo(() => toYmd(new Date()), []);
    const holidaySet = useMemo(() => new Set(holidayDates), [holidayDates]);

    const form = useForm<{
        user_id: string;
        leave_type_id: string;
        duration: string;
        leave_date: string;
        multi_start_date: string;
        multi_end_date: string;
        status: string;
        reason: string;
        uploads: File[];
    }>({
        user_id: !canAssignOthers && authUserId ? authUserId : '',
        leave_type_id: '',
        duration: 'single',
        leave_date: todayStr,
        multi_start_date: todayStr,
        multi_end_date: todayStr,
        status: 'pending',
        reason: '',
        uploads: [],
    });

    const editForm = useForm({
        leave_type_id: '',
        leave_date: '',
        duration: 'single',
        status: 'pending',
        reason: '',
        reject_reason: '',
    });

    useEffect(() => {
        setSearch(filters.search);
    }, [filters.search]);

    useEffect(() => {
        setSelectedIds([]);
    }, [leaves.current_page, view, filters.status, filters.employee_id, filters.leave_type_id]);

    // Fetch live user-wise quotas respecting `show_counter_on_create`
    const quotaRefDate = form.data.duration === 'multiple' ? form.data.multi_start_date : form.data.leave_date;
    useEffect(() => {
        if (!createOpen || !form.data.user_id) {
            setQuotas([]);
            return;
        }
        setLoadingQuotas(true);
        fetch(`/leaves/quotas/${form.data.user_id}?date=${encodeURIComponent(quotaRefDate || todayStr)}`)
            .then((r) => r.json())
            .then((d) => setQuotas(d.quotas ?? []))
            .catch(() => setQuotas([]))
            .finally(() => setLoadingQuotas(false));
    }, [createOpen, form.data.user_id, quotaRefDate, todayStr]);

    // Live Multi-Day working days & holiday skip preview (exact Pms-badarexpo LeaveDrawer parity)
    const multiDayPreview = useMemo(() => {
        if (form.data.duration !== 'multiple' || !form.data.multi_start_date || !form.data.multi_end_date) {
            return null;
        }
        const start = new Date(`${form.data.multi_start_date}T00:00:00`);
        const end = new Date(`${form.data.multi_end_date}T00:00:00`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
            return { invalid: true, workingDays: 0, skippedHolidays: 0, calendarDays: 0 };
        }
        let workingDays = 0;
        let skippedHolidays = 0;
        let calendarDays = 0;
        const cursor = new Date(start);
        while (cursor <= end && calendarDays < 370) {
            calendarDays++;
            const ymd = toYmd(cursor);
            if (holidaySet.has(ymd)) {
                skippedHolidays++;
            } else {
                workingDays++;
            }
            cursor.setDate(cursor.getDate() + 1);
        }
        return { invalid: false, workingDays, skippedHolidays, calendarDays };
    }, [form.data.duration, form.data.multi_start_date, form.data.multi_end_date, holidaySet]);

    const applyFilter = (
        patch: Partial<Props['filters']> & { view?: string; month?: number; year?: number; page?: number },
    ) => {
        const nextReportingTeam =
            patch.reporting_team !== undefined ? patch.reporting_team : filters.reporting_team;
        router.get(
            '/leaves',
            {
                view,
                month,
                year,
                ...filters,
                search,
                ...patch,
                reporting_team: nextReportingTeam ? '1' : '0',
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const toggleSort = (col: SortKey) => {
        const nextDir: 'asc' | 'desc' =
            sortCol === col ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc';
        applyFilter({ sort: col, dir: nextDir, page: 1 });
    };

    const applyDatePreset = (preset: 'today' | 'week' | 'month' | 'year') => {
        const now = new Date();
        if (preset === 'today') {
            const d = toYmd(now);
            applyFilter({ start_date: d, end_date: d, page: 1 });
            return;
        }
        if (preset === 'week') {
            const day = now.getDay();
            const mondayOffset = day === 0 ? -6 : 1 - day;
            const start = new Date(now);
            start.setDate(now.getDate() + mondayOffset);
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            applyFilter({ start_date: toYmd(start), end_date: toYmd(end), page: 1 });
            return;
        }
        if (preset === 'month') {
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            applyFilter({ start_date: toYmd(start), end_date: toYmd(end), page: 1 });
            return;
        }
        const start = new Date(now.getFullYear(), 0, 1);
        const end = new Date(now.getFullYear(), 11, 31);
        applyFilter({ start_date: toYmd(start), end_date: toYmd(end), page: 1 });
    };

    const clearAllFilters = () => {
        setSearch('');
        router.get(
            '/leaves',
            { view, per_page: filters.per_page },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const hasActiveFilters =
        Boolean(filters.search) ||
        filters.status !== 'all' ||
        filters.leave_type_id !== 'all' ||
        filters.employee_id !== 'all' ||
        Boolean(filters.start_date) ||
        Boolean(filters.end_date) ||
        Boolean(filters.reporting_team);

    const openCreateDrawer = () => {
        form.clearErrors();
        form.setData({
            user_id: !canAssignOthers && authUserId ? authUserId : form.data.user_id || authUserId,
            leave_type_id: '',
            duration: 'single',
            leave_date: todayStr,
            multi_start_date: todayStr,
            multi_end_date: todayStr,
            status: 'pending',
            reason: '',
            uploads: [],
        });
        setCreateOpen(true);
    };

    const submitCreate = (addAnother = false) => {
        form.post('/leaves', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Leave request submitted.');
                if (addAnother) {
                    const keepUser = form.data.user_id;
                    form.reset();
                    form.setData({
                        user_id: keepUser,
                        leave_type_id: '',
                        duration: 'single',
                        leave_date: todayStr,
                        multi_start_date: todayStr,
                        multi_end_date: todayStr,
                        status: 'pending',
                        reason: '',
                        uploads: [],
                    });
                } else {
                    setCreateOpen(false);
                    form.reset();
                }
            },
            onError: (errs) => {
                const list = Object.values(errs);
                if (list.length > 0) {
                    toast.error(list.length === 1 ? String(list[0]) : `Please fix ${list.length} errors before submitting.`);
                }
            },
        });
    };

    const openEditLeave = (row: LeaveRow) => {
        setEditRow(row);
        setEditUploads([]);
        editForm.clearErrors();
        const mappedDuration =
            row.duration === 'half day'
                ? row.half_day_type === 'second_half'
                    ? 'second_half'
                    : 'first_half'
                : 'single';
        editForm.setData({
            leave_type_id: String(row.leave_type_id),
            leave_date: row.leave_date,
            duration: mappedDuration,
            status: row.status,
            reason: row.reason,
            reject_reason: row.reject_reason ?? '',
        });
    };

    const submitEditLeave = () => {
        if (!editRow) return;
        setEditSubmitting(true);
        router.post(
            `/leaves/${editRow.id}`,
            {
                _method: 'PUT',
                ...editForm.data,
                uploads: editUploads,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setEditRow(null);
                    setEditUploads([]);
                    toast.success('Leave request updated.');
                },
                onError: (errs) => {
                    const msg = Object.values(errs)[0];
                    toast.error(msg ? String(msg) : 'Failed to update leave.');
                },
                onFinish: () => setEditSubmitting(false),
            },
        );
    };

    const removeAttachment = (leaveId: number, attachmentId: number) => {
        router.delete(`/leaves/${leaveId}/attachments/${attachmentId}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Attachment removed.');
                setEditRow((prev) =>
                    prev
                        ? { ...prev, attachments: prev.attachments.filter((a) => a.id !== attachmentId) }
                        : null,
                );
                setDetailRow((prev) =>
                    prev
                        ? { ...prev, attachments: prev.attachments.filter((a) => a.id !== attachmentId) }
                        : null,
                );
            },
        });
    };

    const loadRelatedGroup = (groupToken: string) => {
        setLoadingRelated(true);
        fetch(`/leaves/related/${encodeURIComponent(groupToken)}`)
            .then((r) => r.json())
            .then((data) => {
                setRelatedItems(data.items ?? []);
                setRelatedPendingCount(Number(data.pending_count ?? 0));
            })
            .catch(() => {
                setRelatedItems([]);
                setRelatedPendingCount(0);
            })
            .finally(() => setLoadingRelated(false));
    };

    const openDetailsDrawer = (row: LeaveRow) => {
        setDetailRow(row);
        if (row.group_token && (row.is_multiple || row.duration === 'multiple')) {
            loadRelatedGroup(row.group_token);
        } else {
            setRelatedItems([]);
            setRelatedPendingCount(0);
        }
    };

    const runPreApprove = (leaveId: number, scope: 'group' | 'single' = 'group') => {
        router.post(
            `/leaves/${leaveId}/pre-approve`,
            { scope },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Leave pre-approved by reporting manager.');
                    if (detailRow?.group_token) {
                        loadRelatedGroup(detailRow.group_token);
                    }
                },
            },
        );
    };

    const toggleSelect = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const allOnPageSelected =
        leaves.data.length > 0 && leaves.data.every((r) => selectedIds.includes(r.id));

    const toggleSelectAllOnPage = () => {
        if (allOnPageSelected) {
            const pageIds = new Set(leaves.data.map((r) => r.id));
            setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
        } else {
            const merged = new Set([...selectedIds, ...leaves.data.map((r) => r.id)]);
            setSelectedIds(Array.from(merged));
        }
    };

    const canBulkStatus = !can || Boolean(can.approve);
    const canBulkDelete = !can || can.delete_scope === 'all' || Boolean(can.delete_approved);
    const showBulkSelection = canBulkStatus || canBulkDelete;

    const runBulkAction = (action: 'approve' | 'reject' | 'pending' | 'delete') => {
        if (selectedIds.length === 0) return;
        router.post(
            '/leaves/bulk-action',
            { ids: selectedIds, action },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    toast.success(`Bulk ${action} applied.`);
                },
            },
        );
    };

    const exportQueryString = useMemo(() => {
        const params = new URLSearchParams();
        params.set('view', view);
        if (filters.status && filters.status !== 'all') params.set('status', filters.status);
        if (filters.employee_id && filters.employee_id !== 'all') params.set('employee_id', filters.employee_id);
        if (filters.leave_type_id && filters.leave_type_id !== 'all') params.set('leave_type_id', filters.leave_type_id);
        if (filters.start_date) params.set('start_date', filters.start_date);
        if (filters.end_date) params.set('end_date', filters.end_date);
        if (filters.reporting_team) params.set('reporting_team', '1');
        if (filters.search) params.set('search', filters.search);
        return params.toString();
    }, [view, filters]);

    // Only show cards where `show_counter_on_create` is TRUE (exact Pms-badarexpo parity)
    const visibleQuotaCards = quotas.filter((q) => q.show_counter_on_create);

    const statusVariant = (s: string) =>
        s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'warning';

    const selectedEmployeeLabel = useMemo(() => {
        if (filters.employee_id === 'all') return null;
        return employees.find((e) => String(e.id) === String(filters.employee_id))?.name ?? null;
    }, [filters.employee_id, employees]);

    const selectedLeaveTypeLabel = useMemo(() => {
        if (filters.leave_type_id === 'all') return null;
        return leaveTypes.find((lt) => String(lt.id) === String(filters.leave_type_id))?.name ?? null;
    }, [filters.leave_type_id, leaveTypes]);

    const renderSortHeader = (col: SortKey, label: string) => {
        const isSorted = sortCol === col;
        const ariaSort = isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined;
        return (
            <th scope="col" aria-sort={ariaSort} className="p-0">
                <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => toggleSort(col)}
                    className="flex min-h-9 w-full items-center gap-1 px-3.5 py-2.5 text-left text-[11px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 cursor-pointer"
                >
                    <span>{label}</span>
                    {isSorted ? (
                        sortDir === 'asc' ? (
                            <ArrowUp aria-hidden="true" className="h-3 w-3 text-foreground shrink-0" />
                        ) : (
                            <ArrowDown aria-hidden="true" className="h-3 w-3 text-foreground shrink-0" />
                        )
                    ) : (
                        <ArrowUpDown aria-hidden="true" className="h-3 w-3 opacity-40 shrink-0" />
                    )}
                </button>
            </th>
        );
    };

    return (
        <AppLayout>
            <Head title="Leaves" />

            <PageHeader
                title="Leaves"
                description="Manage employee leave requests, multi-day batches, reporting manager approvals, quotas, and attachments."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Leaves' },
                ]}
                actions={
                    <>
                        {can?.manage_leave_settings && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/settings?tab=leave_types">
                                    <Settings2 className="h-3.5 w-3.5" /> Leave Settings
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" size="sm" asChild>
                            <a href={`/leaves/export?${exportQueryString}`} download>
                                <Download className="h-3.5 w-3.5" /> Export CSV
                            </a>
                        </Button>
                        {canAddLeave && (
                            <Button size="sm" onClick={openCreateDrawer}>
                                <Plus className="h-3.5 w-3.5" /> Apply Leave
                            </Button>
                        )}
                    </>
                }
            />

            <div className="space-y-4">
                {/* Interactive Clickable KPI Strip (toggles status filter directly like Pms-badarexpo) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-md border border-border bg-card overflow-hidden">
                    {[
                        {
                            key: 'all',
                            label: 'All Requests',
                            value: stats.total,
                            sub: 'Grouped requests',
                            toneClass: 'text-foreground',
                            activeRing: 'bg-primary/5 ring-1 ring-inset ring-primary/30',
                            dot: null,
                        },
                        {
                            key: 'pending',
                            label: 'Pending Review',
                            value: stats.pending,
                            sub: reportingPermission === 'pre-approve' ? 'Manager pre-approval enabled' : 'Awaiting decision',
                            toneClass: 'text-amber-600 dark:text-amber-400',
                            activeRing: 'bg-amber-500/10 ring-1 ring-inset ring-amber-500/40',
                            dot: stats.pending > 0 ? 'bg-amber-500' : null,
                        },
                        {
                            key: 'approved',
                            label: 'Approved',
                            value: stats.approved,
                            sub: 'Synced with attendance',
                            toneClass: 'text-emerald-600 dark:text-emerald-400',
                            activeRing: 'bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/40',
                            dot: null,
                        },
                        {
                            key: 'rejected',
                            label: 'Rejected',
                            value: stats.rejected,
                            sub: 'Declined requests',
                            toneClass: 'text-red-600 dark:text-red-400',
                            activeRing: 'bg-red-500/10 ring-1 ring-inset ring-red-500/40',
                            dot: null,
                        },
                    ].map((card) => {
                        const isActive = filters.status === card.key;
                        return (
                            <button
                                key={card.key}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() =>
                                    applyFilter({
                                        status: isActive && card.key !== 'all' ? 'all' : card.key,
                                        page: 1,
                                    })
                                }
                                className={`px-4 py-3 flex flex-col gap-1 text-left transition-colors hover:bg-muted/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                                    isActive ? card.activeRing : ''
                                }`}
                            >
                                <span className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                                    <span className="inline-flex items-center gap-1.5">
                                        {card.dot && (
                                            <span className={`h-2 w-2 rounded-full animate-pulse ${card.dot}`} />
                                        )}
                                        {card.label}
                                    </span>
                                    {isActive && card.key !== 'all' && (
                                        <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                                            Active
                                        </span>
                                    )}
                                </span>
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className={`text-xl font-semibold tracking-tight tabular-nums ${card.toneClass}`}>
                                        {card.value.toLocaleString()}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground truncate">{card.sub}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* View Mode Tabs + Contextual Bulk Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
                            <button
                                type="button"
                                onClick={() => applyFilter({ view: 'list', page: 1 })}
                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    view === 'list'
                                        ? 'bg-background text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <List className="h-3.5 w-3.5" />
                                All Leaves
                            </button>
                            <button
                                type="button"
                                onClick={() => applyFilter({ view: 'personal', page: 1 })}
                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    view === 'personal'
                                        ? 'bg-background text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <UserCheck className="h-3.5 w-3.5" />
                                My Leaves
                            </button>
                            <button
                                type="button"
                                onClick={() => applyFilter({ view: 'calendar' })}
                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    view === 'calendar'
                                        ? 'bg-background text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Calendar className="h-3.5 w-3.5" />
                                Calendar View
                            </button>
                        </div>

                        {(reportingTeamCount > 0 || filters.reporting_team) && view !== 'personal' && (
                            <Button
                                type="button"
                                variant={filters.reporting_team ? 'default' : 'outline'}
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => applyFilter({ reporting_team: !filters.reporting_team, page: 1 })}
                            >
                                <Users className="h-3.5 w-3.5" />
                                Reporting Team
                                {reportingTeamCount > 0 && (
                                    <span
                                        className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                                            filters.reporting_team
                                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                                : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        {reportingTeamCount}
                                    </span>
                                )}
                            </Button>
                        )}
                    </div>

                    {selectedIds.length > 0 && showBulkSelection && (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs">
                            <span className="font-semibold text-foreground mr-1">
                                {selectedIds.length} selected
                            </span>
                            {canBulkStatus && (
                                <>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                                        onClick={() => runBulkAction('approve')}
                                    >
                                        <Check className="h-3 w-3" /> Approve
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs border-amber-500/40 text-amber-700 dark:text-amber-400"
                                        onClick={() => runBulkAction('pending')}
                                    >
                                        <Clock className="h-3 w-3" /> Set Pending
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs border-red-500/40 text-red-700 dark:text-red-400"
                                        onClick={() => runBulkAction('reject')}
                                    >
                                        <X className="h-3 w-3" /> Reject
                                    </Button>
                                </>
                            )}
                            {canBulkDelete && (
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    className="h-7 text-xs"
                                    onClick={() => runBulkAction('delete')}
                                >
                                    <Trash2 className="h-3 w-3" /> Delete
                                </Button>
                            )}
                            <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs"
                                onClick={() => setSelectedIds([])}
                            >
                                Clear
                            </Button>
                        </div>
                    )}
                </div>

                {/* Personal Leave Balance Cards Strip (My Leaves tab) */}
                {view === 'personal' && personalQuotas.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {personalQuotas.map((q) => {
                            const alloc = Number(q.allocated ?? 0);
                            const used = Number(q.used ?? 0);
                            const rem = Number(q.remaining ?? 0);
                            const pct = alloc > 0 ? Math.min(100, Math.round((used / alloc) * 100)) : 0;
                            return (
                                <Card key={q.leave_type_id} className="p-3 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                                style={{ backgroundColor: q.color || '#2563eb' }}
                                            />
                                            <span className="text-xs font-semibold truncate">{q.name}</span>
                                        </div>
                                        <Badge variant={q.paid ? 'success' : 'secondary'} className="text-[10px]">
                                            {q.paid ? 'Paid' : 'Unpaid'}
                                        </Badge>
                                    </div>
                                    <div className="flex items-baseline justify-between">
                                        <div>
                                            <span className="text-lg font-bold tabular-nums">{rem}</span>
                                            <span className="ml-1 text-[11px] text-muted-foreground">remaining</span>
                                        </div>
                                        <span className="text-[11px] tabular-nums text-muted-foreground">
                                            {used} / {alloc} used
                                        </span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full transition-all"
                                            style={{
                                                width: `${pct}%`,
                                                backgroundColor: q.color || '#2563eb',
                                            }}
                                        />
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}

                {/* Command Filter Bar (Search + Employee + Leave Type + Status + Date Range + Quick Presets) */}
                <Card className="p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <form
                            className="relative w-full sm:w-60"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ search, page: 1 });
                            }}
                        >
                            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search employee, code, reason..."
                                className="h-8 pl-8 text-xs"
                            />
                        </form>

                        {view !== 'personal' && employees.length > 1 && (
                            <div className="w-full sm:w-52">
                                <Combobox
                                    value={filters.employee_id}
                                    onValueChange={(v) => applyFilter({ employee_id: v || 'all', page: 1 })}
                                    options={[
                                        { value: 'all', label: 'All Employees' },
                                        ...employees.map((e) => ({
                                            value: String(e.id),
                                            label: e.name,
                                            sublabel: e.designation ? `${e.code} • ${e.designation}` : e.code,
                                            avatar: e.image_url,
                                            initials: e.initials,
                                        })),
                                    ]}
                                    placeholder="All Employees"
                                    searchPlaceholder="Search employee..."
                                />
                            </div>
                        )}

                        <Select
                            value={filters.leave_type_id}
                            onValueChange={(v) => applyFilter({ leave_type_id: v, page: 1 })}
                        >
                            <SelectTrigger className="h-8 w-full sm:w-44 text-xs">
                                <SelectValue placeholder="All Leave Types" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Leave Types</SelectItem>
                                {leaveTypes.map((lt) => (
                                    <SelectItem key={lt.id} value={String(lt.id)}>
                                        {lt.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={filters.status}
                            onValueChange={(v) => applyFilter({ status: v, page: 1 })}
                        >
                            <SelectTrigger className="h-8 w-full sm:w-36 text-xs">
                                <SelectValue placeholder="All Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="approved">Approved</SelectItem>
                                <SelectItem value="rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>

                        <div className="w-[calc(50%-0.25rem)] sm:w-36">
                            <DatePicker
                                value={filters.start_date}
                                clearable
                                placeholder="From date"
                                onStringChange={(ymd) => applyFilter({ start_date: ymd, page: 1 })}
                            />
                        </div>

                        <div className="w-[calc(50%-0.25rem)] sm:w-36">
                            <DatePicker
                                value={filters.end_date}
                                clearable
                                placeholder="To date"
                                onStringChange={(ymd) => applyFilter({ end_date: ymd, page: 1 })}
                            />
                        </div>

                        <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 text-[11px]">
                            {(
                                [
                                    { key: 'today', label: 'Today' },
                                    { key: 'week', label: 'Week' },
                                    { key: 'month', label: 'Month' },
                                    { key: 'year', label: 'Year' },
                                ] as const
                            ).map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    onClick={() => applyDatePreset(p.key)}
                                    className="rounded px-2 py-1 font-medium text-muted-foreground hover:bg-card hover:text-foreground transition-colors cursor-pointer"
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 text-xs text-muted-foreground hover:text-foreground"
                                onClick={clearAllFilters}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Clear Filters
                            </Button>
                        )}
                    </div>

                    {/* Active Filter Chips */}
                    {hasActiveFilters && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                            <span className="text-muted-foreground">Active:</span>
                            {filters.search && (
                                <Badge variant="secondary" className="gap-1">
                                    Search: "{filters.search}"
                                    <button
                                        type="button"
                                        aria-label="Clear search filter"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilter({ search: '', page: 1 });
                                        }}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                            {selectedEmployeeLabel && (
                                <Badge variant="secondary" className="gap-1">
                                    Employee: {selectedEmployeeLabel}
                                    <button
                                        type="button"
                                        aria-label="Clear employee filter"
                                        onClick={() => applyFilter({ employee_id: 'all', page: 1 })}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                            {selectedLeaveTypeLabel && (
                                <Badge variant="secondary" className="gap-1">
                                    Type: {selectedLeaveTypeLabel}
                                    <button
                                        type="button"
                                        aria-label="Clear leave type filter"
                                        onClick={() => applyFilter({ leave_type_id: 'all', page: 1 })}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                            {filters.status !== 'all' && (
                                <Badge variant="secondary" className="gap-1 capitalize">
                                    Status: {filters.status}
                                    <button
                                        type="button"
                                        aria-label="Clear status filter"
                                        onClick={() => applyFilter({ status: 'all', page: 1 })}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                            {(filters.start_date || filters.end_date) && (
                                <Badge variant="secondary" className="gap-1">
                                    Dates: {filters.start_date || '…'} → {filters.end_date || '…'}
                                    <button
                                        type="button"
                                        aria-label="Clear date range filter"
                                        onClick={() => applyFilter({ start_date: '', end_date: '', page: 1 })}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                            {filters.reporting_team && (
                                <Badge variant="info" className="gap-1">
                                    Reporting Team Only
                                    <button
                                        type="button"
                                        aria-label="Clear reporting team filter"
                                        onClick={() => applyFilter({ reporting_team: false, page: 1 })}
                                        className="ml-0.5 hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                </Badge>
                            )}
                        </div>
                    )}
                </Card>

                {/* Monthly Calendar View */}
                {view === 'calendar' && (
                    <Card className="p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold">
                                {new Date(year, month - 1, 1).toLocaleString('default', {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </h3>
                            <div className="flex gap-1.5">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const prev =
                                            month === 1
                                                ? { month: 12, year: year - 1 }
                                                : { month: month - 1, year };
                                        applyFilter({ view: 'calendar', ...prev });
                                    }}
                                >
                                    Prev
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const now = new Date();
                                        applyFilter({
                                            view: 'calendar',
                                            month: now.getMonth() + 1,
                                            year: now.getFullYear(),
                                        });
                                    }}
                                >
                                    Today
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        const next =
                                            month === 12
                                                ? { month: 1, year: year + 1 }
                                                : { month: month + 1, year };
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
                                <div key={`empty-${i}`} className="min-h-[76px] rounded bg-muted/30 p-1" />
                            ))}
                            {Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => i + 1).map(
                                (day) => {
                                    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                    const dayItems = calendarLeaves.filter((l) => l.leave_date === dateStr);
                                    const isToday = dateStr === todayStr;
                                    const isHoliday = holidaySet.has(dateStr);
                                    return (
                                        <div
                                            key={day}
                                            className={`min-h-[76px] rounded border p-1.5 ${
                                                isToday
                                                    ? 'border-primary bg-primary/5'
                                                    : isHoliday
                                                      ? 'border-amber-500/30 bg-amber-500/5'
                                                      : 'border-border bg-background'
                                            }`}
                                        >
                                            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                                                <span className={isToday ? 'text-primary font-bold' : ''}>{day}</span>
                                                {isHoliday && (
                                                    <span className="text-[9px] font-medium text-amber-600 dark:text-amber-400">
                                                        Holiday
                                                    </span>
                                                )}
                                            </div>
                                            <div className="space-y-1">
                                                {dayItems.slice(0, 3).map((item) => {
                                                    const matchedRow = leaves.data.find(
                                                        (r) =>
                                                            r.id === item.id ||
                                                            (item.group_token && r.group_token === item.group_token),
                                                    );
                                                    return (
                                                        <button
                                                            key={item.id}
                                                            type="button"
                                                            onClick={() => {
                                                                if (matchedRow) {
                                                                    openDetailsDrawer(matchedRow);
                                                                } else {
                                                                    applyFilter({
                                                                        view: 'list',
                                                                        start_date: dateStr,
                                                                        end_date: dateStr,
                                                                    });
                                                                }
                                                            }}
                                                            title={`${item.employee} — ${item.leave_type} (${item.status})`}
                                                            className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-white hover:opacity-90 cursor-pointer"
                                                            style={{ backgroundColor: item.leave_color || '#2563eb' }}
                                                        >
                                                            {item.employee}
                                                        </button>
                                                    );
                                                })}
                                                {dayItems.length > 3 && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            applyFilter({
                                                                view: 'list',
                                                                start_date: dateStr,
                                                                end_date: dateStr,
                                                            })
                                                        }
                                                        className="text-[10px] font-medium text-primary hover:underline cursor-pointer"
                                                    >
                                                        +{dayItems.length - 3} more
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                },
                            )}
                        </div>
                    </Card>
                )}

                {/* Main Grouped Leaves Data Grid */}
                {leaves.data.length === 0 ? (
                    <EmptyState
                        title="No leave requests matched"
                        description={
                            hasActiveFilters
                                ? 'No leave records match your active filters. Try clearing or adjusting your filters.'
                                : 'No leave requests have been recorded yet.'
                        }
                        actionLabel={hasActiveFilters ? 'Clear Filters' : canAddLeave ? 'Apply Leave' : undefined}
                        onAction={
                            hasActiveFilters
                                ? clearAllFilters
                                : canAddLeave
                                  ? openCreateDrawer
                                  : undefined
                        }
                    />
                ) : (
                    <Card className="overflow-hidden">
                        <div
                            role="region"
                            aria-labelledby={captionId}
                            tabIndex={0}
                            className="hidden md:block overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        >
                            <table className="w-full min-w-[920px] text-xs">
                                <caption id={captionId} className="sr-only">
                                    Employee leave requests
                                </caption>
                                <thead>
                                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                        {showBulkSelection && (
                                            <th scope="col" className="w-10 px-3.5 py-2.5">
                                                <Checkbox
                                                    checked={allOnPageSelected}
                                                    onCheckedChange={toggleSelectAllOnPage}
                                                    aria-label="Select all leave rows on this page"
                                                />
                                            </th>
                                        )}
                                        {renderSortHeader('employee', 'Employee')}
                                        {renderSortHeader('leave_date', 'Leave Date')}
                                        {renderSortHeader('duration', 'Duration')}
                                        {renderSortHeader('status', 'Leave Status')}
                                        {renderSortHeader('approved_by', 'Approved By')}
                                        {renderSortHeader('leave_type', 'Leave Type')}
                                        {renderSortHeader('paid', 'Paid')}
                                        <th scope="col" className="px-3.5 py-2.5 text-right w-32">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {leaves.data.map((row) => {
                                        const isChecked = selectedIds.includes(row.id);
                                        const summaryLabel = row.end_date_label
                                            ? `${row.leave_type} (${row.leave_date_label} → ${row.end_date_label})`
                                            : `${row.leave_type} on ${row.leave_date_label}`;

                                        return (
                                            <tr
                                                key={row.id}
                                                className={`transition-colors hover:bg-muted/30 ${
                                                    isChecked ? 'bg-primary/5' : ''
                                                }`}
                                            >
                                                {showBulkSelection && (
                                                    <td className="px-3.5 py-2.5 align-middle">
                                                        <Checkbox
                                                            checked={isChecked}
                                                            onCheckedChange={() => toggleSelect(row.id)}
                                                            aria-label={`Select leave for ${row.employee}`}
                                                        />
                                                    </td>
                                                )}

                                                {/* 1. Employee */}
                                                <td className="px-3.5 py-2.5 align-middle">
                                                    <div className="flex items-center gap-2.5">
                                                        <Avatar className="h-7 w-7">
                                                            {row.employee_image && (
                                                                <AvatarImage src={row.employee_image} alt={row.employee} />
                                                            )}
                                                            <AvatarFallback>{row.employee_initials}</AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                {row.employee_profile_id ? (
                                                                    <Link
                                                                        href={`/employees/${row.employee_profile_id}`}
                                                                        className="font-medium text-foreground hover:text-primary hover:underline truncate"
                                                                    >
                                                                        {row.employee}
                                                                    </Link>
                                                                ) : (
                                                                    <span className="font-medium text-foreground truncate">
                                                                        {row.employee}
                                                                    </span>
                                                                )}
                                                                {row.is_self && (
                                                                    <span className="rounded bg-primary/10 px-1.5 py-0.2 text-[10px] font-semibold text-primary">
                                                                        It&apos;s You
                                                                    </span>
                                                                )}
                                                                {!row.is_self && row.is_direct_report && (
                                                                    <span className="rounded bg-sky-500/10 px-1.5 py-0.2 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                                                                        Team
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground truncate">
                                                                {row.employee_code}
                                                                {row.designation && row.designation !== '—'
                                                                    ? ` • ${row.designation}`
                                                                    : row.department && row.department !== '—'
                                                                      ? ` • ${row.department}`
                                                                      : ''}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* 2. Leave Date + Reason snippet + Attachments badge */}
                                                <td className="px-3.5 py-2.5 align-middle">
                                                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => openDetailsDrawer(row)}
                                                            className="font-medium tabular-nums text-foreground hover:text-primary hover:underline cursor-pointer"
                                                        >
                                                            {row.leave_date_label}
                                                            {row.end_date_label && row.end_date_label !== row.leave_date_label
                                                                ? ` → ${row.end_date_label}`
                                                                : ''}
                                                        </button>
                                                        {row.date_tag && (
                                                            <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                                                {row.date_tag}
                                                            </span>
                                                        )}
                                                        {row.attachments?.length > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openDetailsDrawer(row)}
                                                                title={`${row.attachments.length} supporting file(s)`}
                                                                className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                                                            >
                                                                <Paperclip className="h-2.5 w-2.5" />
                                                                {row.attachments.length}
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground max-w-[230px]">
                                                        <span>{row.weekday}</span>
                                                        {row.reason && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="truncate" title={row.reason}>
                                                                    {row.reason}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* 3. Duration */}
                                                <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                                    {row.is_multiple ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-medium text-foreground">Multiple</span>
                                                            <button
                                                                type="button"
                                                                onClick={() => openDetailsDrawer(row)}
                                                                className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20 cursor-pointer"
                                                            >
                                                                <Layers className="h-2.5 w-2.5" />
                                                                {row.multiple_count} leaves
                                                            </button>
                                                        </div>
                                                    ) : row.duration === 'half day' ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-medium text-foreground">Half Day</span>
                                                            <Badge variant="outline" className="text-[10px]">
                                                                {row.half_day_type === 'second_half'
                                                                    ? '2nd Half'
                                                                    : '1st Half'}
                                                            </Badge>
                                                        </div>
                                                    ) : (
                                                        <span className="capitalize text-muted-foreground">
                                                            {row.duration}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* 4. Leave Status */}
                                                <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                                    {row.is_multiple ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <Badge
                                                                variant={
                                                                    row.pending_in_group > 0
                                                                        ? 'warning'
                                                                        : statusVariant(row.status)
                                                                }
                                                                className="capitalize"
                                                            >
                                                                {row.pending_in_group > 0
                                                                    ? `${row.pending_in_group} Pending`
                                                                    : row.status}
                                                            </Badge>
                                                            <button
                                                                type="button"
                                                                onClick={() => openDetailsDrawer(row)}
                                                                className="inline-flex items-center gap-1 rounded border border-border bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-accent cursor-pointer"
                                                            >
                                                                View Status
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <Badge variant={statusVariant(row.status)} className="capitalize">
                                                                {row.status}
                                                            </Badge>
                                                            {row.status === 'pending' &&
                                                                row.manager_status_permission === 'pre-approve' && (
                                                                    <Badge variant="info" className="text-[10px] gap-0.5">
                                                                        <ShieldCheck className="h-2.5 w-2.5" />
                                                                        Pre-Approved
                                                                    </Badge>
                                                                )}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* 5. Approved By */}
                                                <td className="px-3.5 py-2.5 align-middle">
                                                    {row.approver && row.approver !== '—' ? (
                                                        <div className="flex items-center gap-2">
                                                            <Avatar className="h-6 w-6">
                                                                {row.approver_image && (
                                                                    <AvatarImage
                                                                        src={row.approver_image}
                                                                        alt={row.approver}
                                                                    />
                                                                )}
                                                                <AvatarFallback className="text-[9px]">
                                                                    {row.approver_initials}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="min-w-0">
                                                                <div className="truncate font-medium text-foreground">
                                                                    {row.approver}
                                                                </div>
                                                                {row.approver_designation && (
                                                                    <div className="truncate text-[10px] text-muted-foreground">
                                                                        {row.approver_designation}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </td>

                                                {/* 6. Leave Type */}
                                                <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-1.5 font-medium">
                                                        <span
                                                            className="h-2.5 w-2.5 rounded-full shrink-0"
                                                            style={{ backgroundColor: row.leave_color }}
                                                        />
                                                        <span>{row.leave_type}</span>
                                                    </span>
                                                </td>

                                                {/* 7. Paid */}
                                                <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                                    <Badge variant={row.paid ? 'success' : 'secondary'}>
                                                        {row.paid ? 'Yes' : 'No'}
                                                    </Badge>
                                                </td>

                                                {/* 8. Quick Inline Actions + Overflow Dropdown */}
                                                <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-end gap-1">
                                                        {row.can_approve && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title={
                                                                    row.is_multiple
                                                                        ? 'Approve all pending days in request'
                                                                        : 'Approve leave'
                                                                }
                                                                className="text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700"
                                                                onClick={() => {
                                                                    setDecisionNote('');
                                                                    setApproveTarget({
                                                                        id: row.id,
                                                                        employee: row.employee,
                                                                        summary: summaryLabel,
                                                                        scope: 'group',
                                                                    });
                                                                }}
                                                            >
                                                                <Check className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}

                                                        {row.can_pre_approve && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title="Pre-Approve as Reporting Manager"
                                                                className="text-sky-600 hover:bg-sky-500/10 hover:text-sky-700"
                                                                onClick={() => runPreApprove(row.id, 'group')}
                                                            >
                                                                <ShieldCheck className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}

                                                        {row.can_reject && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title={
                                                                    row.is_multiple
                                                                        ? 'Reject all pending days in request'
                                                                        : 'Reject leave'
                                                                }
                                                                className="text-red-600 hover:bg-red-500/10 hover:text-red-700"
                                                                onClick={() => {
                                                                    setDecisionNote('');
                                                                    setRejectTarget({
                                                                        id: row.id,
                                                                        employee: row.employee,
                                                                        summary: summaryLabel,
                                                                        scope: 'group',
                                                                    });
                                                                }}
                                                            >
                                                                <X className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}

                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    aria-label={`Actions for ${row.employee}'s leave`}
                                                                >
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem onSelect={() => openDetailsDrawer(row)}>
                                                                    <Eye />
                                                                    {row.is_multiple
                                                                        ? `View Related Leaves (${row.multiple_count})`
                                                                        : 'View Details'}
                                                                </DropdownMenuItem>

                                                                {row.can_edit && (
                                                                    <DropdownMenuItem onSelect={() => openEditLeave(row)}>
                                                                        <Pencil /> Edit
                                                                    </DropdownMenuItem>
                                                                )}

                                                                {row.can_pre_approve && (
                                                                    <DropdownMenuItem
                                                                        onSelect={() => runPreApprove(row.id, 'group')}
                                                                        className="text-sky-600 focus:text-sky-600"
                                                                    >
                                                                        <ShieldCheck /> Pre-Approve
                                                                    </DropdownMenuItem>
                                                                )}

                                                                {row.can_approve && (
                                                                    <DropdownMenuItem
                                                                        onSelect={() => {
                                                                            setDecisionNote('');
                                                                            setApproveTarget({
                                                                                id: row.id,
                                                                                employee: row.employee,
                                                                                summary: summaryLabel,
                                                                                scope: 'group',
                                                                            });
                                                                        }}
                                                                        className="text-emerald-600 focus:text-emerald-600"
                                                                    >
                                                                        <Check /> Approve
                                                                    </DropdownMenuItem>
                                                                )}

                                                                {row.can_reject && (
                                                                    <DropdownMenuItem
                                                                        onSelect={() => {
                                                                            setDecisionNote('');
                                                                            setRejectTarget({
                                                                                id: row.id,
                                                                                employee: row.employee,
                                                                                summary: summaryLabel,
                                                                                scope: 'group',
                                                                            });
                                                                        }}
                                                                        className="text-amber-600 focus:text-amber-600"
                                                                    >
                                                                        <X /> Reject
                                                                    </DropdownMenuItem>
                                                                )}

                                                                {row.can_delete && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            onSelect={() =>
                                                                                setDeleteTarget({
                                                                                    id: row.id,
                                                                                    employee: row.employee,
                                                                                    summary: summaryLabel,
                                                                                    scope: row.is_multiple ? 'group' : 'single',
                                                                                })
                                                                            }
                                                                            className="text-destructive focus:text-destructive"
                                                                        >
                                                                            <Trash2 />
                                                                            {row.is_multiple ? 'Delete Request' : 'Delete'}
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Responsive Mobile Cards */}
                        <div className="md:hidden divide-y divide-border">
                            {leaves.data.map((row) => {
                                const summaryLabel = row.end_date_label
                                    ? `${row.leave_type} (${row.leave_date_label} → ${row.end_date_label})`
                                    : `${row.leave_type} on ${row.leave_date_label}`;
                                return (
                                    <div key={row.id} className="p-3.5 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Avatar className="h-7 w-7">
                                                    {row.employee_image && (
                                                        <AvatarImage src={row.employee_image} alt={row.employee} />
                                                    )}
                                                    <AvatarFallback>{row.employee_initials}</AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-semibold text-foreground truncate">
                                                        {row.employee}
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground truncate">
                                                        {row.leave_type} • {row.leave_date_label}
                                                        {row.end_date_label ? ` → ${row.end_date_label}` : ''}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {row.is_multiple && (
                                                    <Badge variant="outline" className="text-[10px]">
                                                        {row.multiple_count}d
                                                    </Badge>
                                                )}
                                                <Badge variant={statusVariant(row.status)} className="capitalize">
                                                    {row.status}
                                                </Badge>
                                            </div>
                                        </div>
                                        {row.reason && (
                                            <p className="text-[11px] text-muted-foreground line-clamp-2">{row.reason}</p>
                                        )}
                                        <div className="flex items-center justify-between pt-1">
                                            <span className="text-[11px] text-muted-foreground">
                                                Paid: {row.paid ? 'Yes' : 'No'}
                                                {row.approver !== '—' ? ` • By ${row.approver}` : ''}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 text-xs"
                                                    onClick={() => openDetailsDrawer(row)}
                                                >
                                                    Details
                                                </Button>
                                                {row.can_approve && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-xs text-emerald-600"
                                                        onClick={() => {
                                                            setDecisionNote('');
                                                            setApproveTarget({
                                                                id: row.id,
                                                                employee: row.employee,
                                                                summary: summaryLabel,
                                                                scope: 'group',
                                                            });
                                                        }}
                                                    >
                                                        Approve
                                                    </Button>
                                                )}
                                                {row.can_reject && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-xs text-red-600"
                                                        onClick={() => {
                                                            setDecisionNote('');
                                                            setRejectTarget({
                                                                id: row.id,
                                                                employee: row.employee,
                                                                summary: summaryLabel,
                                                                scope: 'group',
                                                            });
                                                        }}
                                                    >
                                                        Reject
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <TablePagination
                            currentPage={leaves.current_page}
                            lastPage={leaves.last_page}
                            total={leaves.total}
                            perPage={filters.per_page}
                            prevPageUrl={leaves.prev_page_url}
                            nextPageUrl={leaves.next_page_url}
                            label="leave requests"
                            onPerPageChange={(size) => applyFilter({ per_page: size, page: 1 })}
                        />
                    </Card>
                )}
            </div>

            {/* 1. Apply / Assign Leave Slide-Over Drawer */}
            <ActionDrawer
                open={createOpen}
                onOpenChange={setCreateOpen}
                title={canAssignOthers ? 'Apply / Assign Leave' : 'Apply for Leave'}
                description="Select leave type, duration, dates, and attach any supporting documents."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                            Cancel
                        </Button>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => submitCreate(true)}
                            >
                                Save &amp; Add Another
                            </Button>
                            <Button
                                type="button"
                                disabled={form.processing || Boolean(multiDayPreview?.invalid)}
                                onClick={() => submitCreate(false)}
                            >
                                {form.processing ? 'Submitting...' : 'Submit Leave'}
                            </Button>
                        </div>
                    </>
                }
            >
                <form
                    id="leave-create-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        submitCreate(false);
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Employee</Label>
                            {canAssignOthers ? (
                                <Combobox
                                    value={form.data.user_id}
                                    invalid={Boolean(form.errors.user_id)}
                                    onValueChange={(v) => {
                                        form.setData((prev) => ({
                                            ...prev,
                                            user_id: v,
                                            leave_type_id: '',
                                        }));
                                    }}
                                    options={employees.map((e) => ({
                                        value: String(e.id),
                                        label: e.name,
                                        sublabel: e.designation ? `${e.code} • ${e.designation}` : e.code,
                                        avatar: e.image_url,
                                        initials: e.initials,
                                    }))}
                                    placeholder="Choose employee..."
                                />
                            ) : (
                                <div className="flex h-8 items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 text-xs font-medium text-foreground">
                                    <span>{auth?.user?.name ?? 'Current Employee'}</span>
                                </div>
                            )}
                            {form.errors.user_id && (
                                <p className="text-[11px] text-destructive">{form.errors.user_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label required>Leave Type</Label>
                                {can?.manage_leave_settings && (
                                    <Link
                                        href="/settings?tab=leave_types"
                                        className="text-[11px] font-medium text-primary hover:underline"
                                    >
                                        + Manage Types
                                    </Link>
                                )}
                            </div>
                            <Combobox
                                value={form.data.leave_type_id}
                                invalid={Boolean(form.errors.leave_type_id)}
                                onValueChange={(v) => form.setData('leave_type_id', v)}
                                options={(quotas.length > 0
                                    ? quotas
                                    : leaveTypes.map((lt) => ({
                                          leave_type_id: lt.id,
                                          name: lt.name,
                                          show_counter_on_create: lt.show_counter_on_create,
                                          remaining: null,
                                          paid: lt.paid,
                                      }))
                                ).map((lt) => ({
                                    value: String(lt.leave_type_id),
                                    label: lt.name,
                                    sublabel:
                                        lt.show_counter_on_create && lt.remaining !== null
                                            ? `${lt.remaining} day(s) remaining • ${lt.paid ? 'Paid' : 'Unpaid'}`
                                            : lt.paid
                                              ? 'Paid leave'
                                              : 'Unpaid leave',
                                }))}
                                placeholder="Choose leave type..."
                            />
                            {form.errors.leave_type_id && (
                                <p className="text-[11px] text-destructive">{form.errors.leave_type_id}</p>
                            )}
                        </div>
                    </div>

                    {/* User-wise Quota Balance Cards (respects show_counter_on_create) */}
                    {loadingQuotas && (
                        <p className="text-[11px] text-muted-foreground">Loading employee leave balances...</p>
                    )}
                    {!loadingQuotas && visibleQuotaCards.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {visibleQuotaCards.map((q) => {
                                const selected = String(q.leave_type_id) === form.data.leave_type_id;
                                const alloc = Number(q.allocated ?? 0);
                                const used = Number(q.used ?? 0);
                                const pct = alloc > 0 ? Math.min(100, Math.round((used / alloc) * 100)) : 0;
                                return (
                                    <button
                                        key={q.leave_type_id}
                                        type="button"
                                        onClick={() => form.setData('leave_type_id', String(q.leave_type_id))}
                                        className={`rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                                            selected
                                                ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                                                : 'border-border bg-card hover:bg-muted/40'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold">
                                            <span className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className="h-2 w-2 rounded-full shrink-0"
                                                    style={{ backgroundColor: q.color }}
                                                />
                                                <span className="truncate">{q.name}</span>
                                            </span>
                                            <span className="text-[10px] font-normal text-muted-foreground shrink-0">
                                                {q.paid ? 'Paid' : 'Unpaid'}
                                            </span>
                                        </div>
                                        <div className="mt-1 flex items-baseline justify-between">
                                            <span className="text-base font-bold tabular-nums">
                                                {q.remaining}{' '}
                                                <span className="text-[10px] font-normal text-muted-foreground">
                                                    left
                                                </span>
                                            </span>
                                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                                {q.used}/{q.allocated} used
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full"
                                                style={{ width: `${pct}%`, backgroundColor: q.color }}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Duration Selector */}
                    <div className="space-y-1.5">
                        <Label>Duration</Label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {[
                                { value: 'single', label: 'Single Day' },
                                { value: 'multiple', label: 'Multiple Days' },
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

                    {/* Date Pickers + Working Days / Skipped Holidays Live Pill */}
                    {form.data.duration === 'multiple' ? (
                        <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label required>Start Date</Label>
                                    <DatePicker
                                        value={form.data.multi_start_date}
                                        invalid={Boolean(form.errors.multi_start_date)}
                                        onStringChange={(ymd) => form.setData('multi_start_date', ymd)}
                                    />
                                    {form.errors.multi_start_date && (
                                        <p className="text-[11px] text-destructive">{form.errors.multi_start_date}</p>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label required>End Date</Label>
                                    <DatePicker
                                        value={form.data.multi_end_date}
                                        invalid={Boolean(form.errors.multi_end_date)}
                                        onStringChange={(ymd) => form.setData('multi_end_date', ymd)}
                                    />
                                    {form.errors.multi_end_date && (
                                        <p className="text-[11px] text-destructive">{form.errors.multi_end_date}</p>
                                    )}
                                </div>
                            </div>
                            {multiDayPreview && (
                                <div
                                    className={`rounded-md border px-3 py-2 text-xs ${
                                        multiDayPreview.invalid
                                            ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                            : 'border-primary/30 bg-primary/5 text-foreground'
                                    }`}
                                >
                                    {multiDayPreview.invalid ? (
                                        'End date must be on or after the start date.'
                                    ) : (
                                        <span className="font-medium">
                                            {multiDayPreview.workingDays} working day(s) will be deducted
                                            {multiDayPreview.skippedHolidays > 0 && (
                                                <span className="ml-1 text-muted-foreground">
                                                    ({multiDayPreview.skippedHolidays} holiday
                                                    {multiDayPreview.skippedHolidays > 1 ? 's' : ''} automatically
                                                    skipped)
                                                </span>
                                            )}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Label required>Leave Date</Label>
                            <DatePicker
                                value={form.data.leave_date}
                                invalid={Boolean(form.errors.leave_date)}
                                onStringChange={(ymd) => form.setData('leave_date', ymd)}
                            />
                            {form.errors.leave_date && (
                                <p className="text-[11px] text-destructive">{form.errors.leave_date}</p>
                            )}
                        </div>
                    )}

                    {/* Initial Status (Admins / Global Approvers only, like Pms-badarexpo) */}
                    {can?.approve && (
                        <div className="space-y-1.5">
                            <Label>Initial Status</Label>
                            <Select value={form.data.status} onValueChange={(v) => form.setData('status', v)}>
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">Pending Review</SelectItem>
                                    <SelectItem value="approved">Approved Immediately</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {/* Reason with 2000-character counter */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label required>Reason for Absence</Label>
                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                {form.data.reason.length}/2000
                            </span>
                        </div>
                        <Textarea
                            value={form.data.reason}
                            maxLength={2000}
                            rows={3}
                            onChange={(e) => form.setData('reason', e.target.value)}
                            placeholder="Provide context or handover notes for this leave..."
                        />
                        {form.errors.reason && (
                            <p className="text-[11px] text-destructive">{form.errors.reason}</p>
                        )}
                    </div>

                    {/* Supporting File Attachments */}
                    <div className="space-y-1.5">
                        <Label>Supporting Documents (Optional)</Label>
                        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-card px-3 py-3 text-center text-xs text-muted-foreground hover:border-primary/50 hover:bg-muted/30 transition-colors">
                            <Upload className="h-4 w-4 text-muted-foreground" />
                            <span>
                                <span className="font-medium text-foreground">Click to attach files</span> (medical
                                slips, travel docs — up to 10 MB each)
                            </span>
                            <input
                                type="file"
                                multiple
                                className="sr-only"
                                onChange={(e) => {
                                    const picked = e.target.files ? Array.from(e.target.files) : [];
                                    if (picked.length > 0) {
                                        form.setData('uploads', [...form.data.uploads, ...picked]);
                                    }
                                    e.currentTarget.value = '';
                                }}
                            />
                        </label>
                        {form.data.uploads.length > 0 && (
                            <ul className="space-y-1 pt-1">
                                {form.data.uploads.map((file, idx) => (
                                    <li
                                        key={`${file.name}-${idx}`}
                                        className="flex items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5 text-xs"
                                    >
                                        <span className="flex items-center gap-1.5 truncate">
                                            <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                            <span className="truncate">{file.name}</span>
                                            <span className="text-[10px] text-muted-foreground shrink-0">
                                                ({Math.max(1, Math.round(file.size / 1024))} KB)
                                            </span>
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${file.name}`}
                                            onClick={() =>
                                                form.setData(
                                                    'uploads',
                                                    form.data.uploads.filter((_, i) => i !== idx),
                                                )
                                            }
                                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </form>
            </ActionDrawer>

            {/* 2. Edit Leave Drawer */}
            <ActionDrawer
                open={Boolean(editRow)}
                onOpenChange={(o) => !o && setEditRow(null)}
                title={`Edit Leave — ${editRow?.employee ?? ''}`}
                description="Modify pending leave details or attach additional documents."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setEditRow(null)}>
                            Cancel
                        </Button>
                        <Button type="button" disabled={editSubmitting} onClick={submitEditLeave}>
                            {editSubmitting ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Leave Type</Label>
                        <Select
                            value={editForm.data.leave_type_id}
                            onValueChange={(v) => editForm.setData('leave_type_id', v)}
                        >
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {leaveTypes.map((lt) => (
                                    <SelectItem key={lt.id} value={String(lt.id)}>
                                        {lt.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Date</Label>
                            <DatePicker
                                value={editForm.data.leave_date}
                                onStringChange={(ymd) => editForm.setData('leave_date', ymd)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Duration</Label>
                            <Select
                                value={editForm.data.duration}
                                onValueChange={(v) => editForm.setData('duration', v)}
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="single">Full Day</SelectItem>
                                    <SelectItem value="first_half">Half Day (1st Half)</SelectItem>
                                    <SelectItem value="second_half">Half Day (2nd Half)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {can?.approve && (
                        <div className="space-y-1.5">
                            <Label required>Status</Label>
                            <Select
                                value={editForm.data.status}
                                onValueChange={(v) => editForm.setData('status', v)}
                            >
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="approved">Approved</SelectItem>
                                    <SelectItem value="rejected">Rejected</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label required>Reason</Label>
                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                {editForm.data.reason.length}/2000
                            </span>
                        </div>
                        <Textarea
                            value={editForm.data.reason}
                            maxLength={2000}
                            rows={3}
                            onChange={(e) => editForm.setData('reason', e.target.value)}
                        />
                    </div>

                    {editForm.data.status === 'rejected' && (
                        <div className="space-y-1.5">
                            <Label>Rejection Reason</Label>
                            <Textarea
                                value={editForm.data.reject_reason}
                                onChange={(e) => editForm.setData('reject_reason', e.target.value)}
                            />
                        </div>
                    )}

                    {/* Existing & New Supporting Attachments */}
                    <div className="space-y-2 pt-1">
                        <Label>Supporting Attachments</Label>
                        {editRow && editRow.attachments.length > 0 && (
                            <ul className="space-y-1">
                                {editRow.attachments.map((att) => (
                                    <li
                                        key={att.id}
                                        className="flex items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5 text-xs"
                                    >
                                        <a
                                            href={att.download_url}
                                            className="flex items-center gap-1.5 truncate font-medium text-primary hover:underline"
                                        >
                                            <FileText className="h-3.5 w-3.5 shrink-0" />
                                            <span className="truncate">{att.filename}</span>
                                            <span className="text-[10px] text-muted-foreground">({att.size})</span>
                                        </a>
                                        <button
                                            type="button"
                                            aria-label={`Delete ${att.filename}`}
                                            onClick={() => removeAttachment(editRow.id, att.id)}
                                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Attach additional files</span>
                            <input
                                type="file"
                                multiple
                                className="sr-only"
                                onChange={(e) => {
                                    const picked = e.target.files ? Array.from(e.target.files) : [];
                                    if (picked.length > 0) {
                                        setEditUploads((prev) => [...prev, ...picked]);
                                    }
                                    e.currentTarget.value = '';
                                }}
                            />
                        </label>

                        {editUploads.length > 0 && (
                            <ul className="space-y-1">
                                {editUploads.map((file, idx) => (
                                    <li
                                        key={`${file.name}-${idx}`}
                                        className="flex items-center justify-between gap-2 rounded border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs"
                                    >
                                        <span className="truncate">{file.name} (new)</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEditUploads((prev) => prev.filter((_, i) => i !== idx))
                                            }
                                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </ActionDrawer>

            {/* 3. View Leave Details & Related Multi-Day Leaves Drawer */}
            <ActionDrawer
                open={Boolean(detailRow)}
                onOpenChange={(o) => !o && setDetailRow(null)}
                size="lg"
                title={
                    detailRow?.is_multiple
                        ? `Multi-Day Leave Request (${detailRow.multiple_count} Days)`
                        : 'Leave Request Details'
                }
                description={
                    detailRow
                        ? `${detailRow.employee} • ${detailRow.leave_type}`
                        : undefined
                }
                badge={
                    detailRow ? (
                        <Badge variant={statusVariant(detailRow.status)} className="capitalize">
                            {detailRow.is_multiple && detailRow.pending_in_group > 0
                                ? `${detailRow.pending_in_group} Pending`
                                : detailRow.status}
                        </Badge>
                    ) : undefined
                }
                footer={
                    detailRow ? (
                        <>
                            <Button type="button" variant="ghost" onClick={() => setDetailRow(null)}>
                                Close
                            </Button>
                            <div className="flex flex-wrap items-center gap-2">
                                {detailRow.can_pre_approve && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="text-sky-600 border-sky-500/40"
                                        onClick={() => runPreApprove(detailRow.id, 'group')}
                                    >
                                        <ShieldCheck className="h-3.5 w-3.5" /> Pre-Approve
                                    </Button>
                                )}
                                {detailRow.can_reject && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="text-red-600 border-red-500/40"
                                        onClick={() => {
                                            setDecisionNote('');
                                            setRejectTarget({
                                                id: detailRow.id,
                                                employee: detailRow.employee,
                                                summary: detailRow.is_multiple
                                                    ? `all pending days (${detailRow.leave_date_label} → ${detailRow.end_date_label})`
                                                    : `${detailRow.leave_type} on ${detailRow.leave_date_label}`,
                                                scope: 'group',
                                            });
                                        }}
                                    >
                                        <X className="h-3.5 w-3.5" />
                                        {detailRow.is_multiple ? 'Reject All Pending' : 'Reject'}
                                    </Button>
                                )}
                                {detailRow.can_approve && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            setDecisionNote('');
                                            setApproveTarget({
                                                id: detailRow.id,
                                                employee: detailRow.employee,
                                                summary: detailRow.is_multiple
                                                    ? `all pending days (${detailRow.leave_date_label} → ${detailRow.end_date_label})`
                                                    : `${detailRow.leave_type} on ${detailRow.leave_date_label}`,
                                                scope: 'group',
                                            });
                                        }}
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                        {detailRow.is_multiple ? 'Approve All Pending' : 'Approve'}
                                    </Button>
                                )}
                            </div>
                        </>
                    ) : undefined
                }
            >
                {detailRow && (
                    <div className="space-y-4">
                        {/* Employee & Leave Summary Card */}
                        <Card className="p-3.5 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Avatar className="h-9 w-9">
                                        {detailRow.employee_image && (
                                            <AvatarImage
                                                src={detailRow.employee_image}
                                                alt={detailRow.employee}
                                            />
                                        )}
                                        <AvatarFallback>{detailRow.employee_initials}</AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-sm font-semibold truncate">
                                                {detailRow.employee}
                                            </span>
                                            {detailRow.employee_profile_id && (
                                                <Link
                                                    href={`/employees/${detailRow.employee_profile_id}`}
                                                    className="text-muted-foreground hover:text-primary"
                                                    title="View employee profile"
                                                >
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                </Link>
                                            )}
                                        </div>
                                        <div className="text-xs text-muted-foreground truncate">
                                            {detailRow.employee_code} • {detailRow.designation} •{' '}
                                            {detailRow.department}
                                        </div>
                                    </div>
                                </div>
                                <Badge variant={detailRow.paid ? 'success' : 'secondary'}>
                                    {detailRow.paid ? 'Paid Leave' : 'Unpaid Leave'}
                                </Badge>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 border-t border-border pt-3 text-xs">
                                <div>
                                    <div className="text-[11px] text-muted-foreground">Leave Type</div>
                                    <div className="mt-0.5 flex items-center gap-1.5 font-medium">
                                        <span
                                            className="h-2.5 w-2.5 rounded-full"
                                            style={{ backgroundColor: detailRow.leave_color }}
                                        />
                                        {detailRow.leave_type}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[11px] text-muted-foreground">Date(s)</div>
                                    <div className="mt-0.5 font-medium tabular-nums">
                                        {detailRow.leave_date_label}
                                        {detailRow.end_date_label ? ` → ${detailRow.end_date_label}` : ''}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[11px] text-muted-foreground">Duration</div>
                                    <div className="mt-0.5 font-medium capitalize">
                                        {detailRow.is_multiple
                                            ? `Multiple (${detailRow.multiple_count} days)`
                                            : detailRow.duration === 'half day'
                                              ? `Half Day (${detailRow.half_day_type === 'second_half' ? '2nd Half' : '1st Half'})`
                                              : detailRow.duration}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[11px] text-muted-foreground">Reviewed By</div>
                                    <div className="mt-0.5 font-medium">{detailRow.approver}</div>
                                </div>
                                {detailRow.approved_at_label && (
                                    <div>
                                        <div className="text-[11px] text-muted-foreground">Decision At</div>
                                        <div className="mt-0.5 font-medium">{detailRow.approved_at_label}</div>
                                    </div>
                                )}
                                {detailRow.manager_status_permission === 'pre-approve' && (
                                    <div>
                                        <div className="text-[11px] text-muted-foreground">Manager Status</div>
                                        <div className="mt-0.5 font-medium text-sky-600 dark:text-sky-400">
                                            Pre-Approved
                                        </div>
                                    </div>
                                )}
                            </div>

                            {detailRow.reason && (
                                <div className="border-t border-border pt-2.5 text-xs">
                                    <div className="text-[11px] font-medium text-muted-foreground">
                                        Reason for Leave
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap text-foreground">
                                        {detailRow.reason}
                                    </p>
                                </div>
                            )}

                            {detailRow.approve_reason && (
                                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-xs">
                                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                                        Approval Note
                                    </div>
                                    <p className="mt-0.5 text-foreground">{detailRow.approve_reason}</p>
                                </div>
                            )}

                            {detailRow.reject_reason && (
                                <div className="rounded-md border border-red-500/30 bg-red-500/5 p-2.5 text-xs">
                                    <div className="font-semibold text-red-700 dark:text-red-400">
                                        Rejection Reason
                                    </div>
                                    <p className="mt-0.5 text-foreground">{detailRow.reject_reason}</p>
                                </div>
                            )}
                        </Card>

                        {/* Supporting Attachments Section */}
                        {detailRow.attachments.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="text-xs font-semibold text-foreground">
                                    Supporting Documents ({detailRow.attachments.length})
                                </h4>
                                <div className="space-y-1.5">
                                    {detailRow.attachments.map((att) => (
                                        <div
                                            key={att.id}
                                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <FileText className="h-4 w-4 text-primary shrink-0" />
                                                <div className="min-w-0">
                                                    <div className="truncate font-medium">{att.filename}</div>
                                                    <div className="text-[10px] text-muted-foreground">
                                                        {att.size}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {att.url && (
                                                    <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
                                                        <a href={att.url} target="_blank" rel="noreferrer">
                                                            View
                                                        </a>
                                                    </Button>
                                                )}
                                                <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
                                                    <a href={att.download_url} download>
                                                        <Download className="h-3 w-3" /> Download
                                                    </a>
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Day-by-Day Multi-Day Breakdown (exact Pms-badarexpo View Related Leaves table) */}
                        {detailRow.is_multiple && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-semibold text-foreground">
                                        Individual Days in This Request
                                    </h4>
                                    {relatedPendingCount > 0 && (
                                        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                            {relatedPendingCount} day(s) still pending
                                        </span>
                                    )}
                                </div>

                                {loadingRelated ? (
                                    <p className="text-xs text-muted-foreground">Loading individual leave days...</p>
                                ) : (
                                    <div className="divide-y divide-border rounded-md border border-border bg-card overflow-hidden">
                                        {relatedItems.map((day) => (
                                            <div
                                                key={day.id}
                                                className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                                            >
                                                <div>
                                                    <div className="font-medium tabular-nums text-foreground">
                                                        {day.leave_date_label}{' '}
                                                        <span className="text-muted-foreground font-normal">
                                                            ({day.weekday})
                                                        </span>
                                                    </div>
                                                    {day.approver !== '—' && day.status !== 'pending' && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            Reviewed by {day.approver}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant={statusVariant(day.status)} className="capitalize">
                                                        {day.status}
                                                    </Badge>
                                                    {day.status === 'pending' &&
                                                        day.manager_status_permission === 'pre-approve' && (
                                                            <Badge variant="info" className="text-[10px]">
                                                                Pre-Approved
                                                            </Badge>
                                                        )}

                                                    {day.can_pre_approve && (
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="ghost"
                                                            title="Pre-approve this day"
                                                            className="text-sky-600"
                                                            onClick={() => runPreApprove(day.id, 'single')}
                                                        >
                                                            <ShieldCheck className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    {day.can_approve && (
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="ghost"
                                                            title="Approve this single day"
                                                            className="text-emerald-600"
                                                            onClick={() => {
                                                                setDecisionNote('');
                                                                setApproveTarget({
                                                                    id: day.id,
                                                                    employee: day.employee,
                                                                    summary: `${day.leave_type} on ${day.leave_date_label} (single day)`,
                                                                    scope: 'single',
                                                                });
                                                            }}
                                                        >
                                                            <Check className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    {day.can_reject && (
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="ghost"
                                                            title="Reject this single day"
                                                            className="text-red-600"
                                                            onClick={() => {
                                                                setDecisionNote('');
                                                                setRejectTarget({
                                                                    id: day.id,
                                                                    employee: day.employee,
                                                                    summary: `${day.leave_type} on ${day.leave_date_label} (single day)`,
                                                                    scope: 'single',
                                                                });
                                                            }}
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    {day.can_delete && (
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="ghost"
                                                            title="Delete this single day"
                                                            className="text-destructive"
                                                            onClick={() =>
                                                                setDeleteTarget({
                                                                    id: day.id,
                                                                    employee: day.employee,
                                                                    summary: `${day.leave_type} on ${day.leave_date_label} (single day)`,
                                                                    scope: 'single',
                                                                })
                                                            }
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </ActionDrawer>

            {/* Decision & Delete Confirmation Modals */}
            <ConfirmDialog
                open={Boolean(approveTarget)}
                onOpenChange={(o) => !o && setApproveTarget(null)}
                title={`Approve leave for ${approveTarget?.employee ?? ''}?`}
                description={approveTarget?.summary ?? ''}
                confirmLabel="Approve"
                variant="success"
                onConfirm={() => {
                    if (!approveTarget) return;
                    router.post(
                        `/leaves/${approveTarget.id}/approve`,
                        { reason: decisionNote, scope: approveTarget.scope },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                toast.success('Leave approved.');
                                if (detailRow?.group_token) {
                                    loadRelatedGroup(detailRow.group_token);
                                }
                            },
                        },
                    );
                }}
            >
                <Textarea
                    placeholder="Optional approval note..."
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                />
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(rejectTarget)}
                onOpenChange={(o) => !o && setRejectTarget(null)}
                title={`Reject leave for ${rejectTarget?.employee ?? ''}?`}
                description={rejectTarget?.summary ?? ''}
                confirmLabel="Reject"
                variant="destructive"
                onConfirm={() => {
                    if (!rejectTarget) return;
                    router.post(
                        `/leaves/${rejectTarget.id}/reject`,
                        { reason: decisionNote, scope: rejectTarget.scope },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                toast.warning('Leave rejected.');
                                if (detailRow?.group_token) {
                                    loadRelatedGroup(detailRow.group_token);
                                }
                            },
                        },
                    );
                }}
            >
                <Textarea
                    placeholder="Reason for rejection (optional)..."
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                />
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(o) => !o && setDeleteTarget(null)}
                title={
                    deleteTarget?.scope === 'group'
                        ? 'Delete entire multi-day leave request?'
                        : 'Delete leave record?'
                }
                description={
                    deleteTarget
                        ? `Remove ${deleteTarget.employee}'s ${deleteTarget.summary}?`
                        : ''
                }
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleteTarget) return;
                    router.delete(`/leaves/${deleteTarget.id}`, {
                        data: { scope: deleteTarget.scope },
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.error('Leave record deleted.');
                            if (deleteTarget.scope === 'group') {
                                setDetailRow(null);
                            } else if (detailRow?.group_token) {
                                loadRelatedGroup(detailRow.group_token);
                            }
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
