import { Head, Link, router, usePage } from '@inertiajs/react';
import { Download, Plus, Settings2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { PageHeader } from '@/components/erp/PageHeader';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/Layouts/AppLayout';
import type { SharedProps } from '@/types';
import { LeaveApplyEditDrawers } from './components/LeaveApplyEditDrawers';
import { LeaveDetailsDrawer } from './components/LeaveDetailsDrawer';
import { LeavesCalendarCard, LeavesKpiAndFilters } from './components/LeavesKpiAndFilters';
import { LeavesTable } from './components/LeavesTable';
import { toYmd, type DecisionTarget, type LeaveRow, type LeavesPageProps, type RelatedLeaveItem, type SortKey } from './types';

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
}: LeavesPageProps) {
    const { auth } = usePage<SharedProps>().props;
    const authUserId = auth?.user?.id ? String(auth.user.id) : '';
    const authUserName = auth?.user?.name ?? 'Current Employee';
    const canAssignOthers = can ? Boolean(can.can_assign_others) : true;
    const canAddLeave = can ? Boolean(can.add) : true;

    const [search, setSearch] = useState(filters.search);
    const [createOpen, setCreateOpen] = useState(false);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [detailRow, setDetailRow] = useState<LeaveRow | null>(null);
    const [relatedItems, setRelatedItems] = useState<RelatedLeaveItem[]>([]);
    const [relatedPendingCount, setRelatedPendingCount] = useState(0);
    const [loadingRelated, setLoadingRelated] = useState(false);
    const [editRow, setEditRow] = useState<LeaveRow | null>(null);

    const [approveTarget, setApproveTarget] = useState<DecisionTarget | null>(null);
    const [rejectTarget, setRejectTarget] = useState<DecisionTarget | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DecisionTarget | null>(null);
    const [decisionNote, setDecisionNote] = useState('');

    const sortCol: SortKey = filters.sort ?? 'leave_date';
    const sortDir: 'asc' | 'desc' = filters.dir ?? 'desc';
    const todayStr = useMemo(() => toYmd(new Date()), []);
    const holidaySet = useMemo(() => new Set(holidayDates), [holidayDates]);

    useEffect(() => {
        setSearch(filters.search);
    }, [filters.search]);

    useEffect(() => {
        setSelectedIds([]);
    }, [leaves.current_page, view, filters.status, filters.employee_id, filters.leave_type_id]);

    const applyFilter = (
        patch: Partial<LeavesPageProps['filters']> & { view?: string; month?: number; year?: number; page?: number },
    ) => {
        const nextReportingTeam = patch.reporting_team !== undefined ? patch.reporting_team : filters.reporting_team;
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
            { preserveState: true, preserveScroll: true, replace: true, only: ['view', 'month', 'year', 'calendarLeaves', 'leaves', 'stats', 'filters'] },
        );
    };

    const clearAllFilters = () => {
        setSearch('');
        router.get('/leaves', { view, per_page: filters.per_page }, { preserveState: true, preserveScroll: true, replace: true, only: ['view', 'month', 'year', 'calendarLeaves', 'leaves', 'stats', 'filters'] });
    };

    const hasActiveFilters =
        Boolean(filters.search) ||
        filters.status !== 'all' ||
        filters.leave_type_id !== 'all' ||
        filters.employee_id !== 'all' ||
        Boolean(filters.start_date) ||
        Boolean(filters.end_date) ||
        Boolean(filters.reporting_team);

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
                    if (detailRow?.group_token) loadRelatedGroup(detailRow.group_token);
                },
            },
        );
    };

    const removeAttachment = (leaveId: number, attachmentId: number) => {
        router.delete(`/leaves/${leaveId}/attachments/${attachmentId}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Attachment removed.');
                setEditRow((prev) =>
                    prev ? { ...prev, attachments: prev.attachments.filter((a) => a.id !== attachmentId) } : null,
                );
                setDetailRow((prev) =>
                    prev ? { ...prev, attachments: prev.attachments.filter((a) => a.id !== attachmentId) } : null,
                );
            },
        });
    };

    const canBulkStatus = !can || Boolean(can.approve);
    const canBulkDelete = !can || can.delete_scope === 'all' || Boolean(can.delete_approved);
    const showBulkSelection = canBulkStatus || canBulkDelete;

    const exportQueryString = useMemo(() => {
        const params = new URLSearchParams({ view });
        if (filters.status && filters.status !== 'all') params.set('status', filters.status);
        if (filters.employee_id && filters.employee_id !== 'all') params.set('employee_id', filters.employee_id);
        if (filters.leave_type_id && filters.leave_type_id !== 'all') params.set('leave_type_id', filters.leave_type_id);
        if (filters.start_date) params.set('start_date', filters.start_date);
        if (filters.end_date) params.set('end_date', filters.end_date);
        if (filters.reporting_team) params.set('reporting_team', '1');
        if (filters.search) params.set('search', filters.search);
        return params.toString();
    }, [view, filters]);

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
                            <Button size="sm" onClick={() => setCreateOpen(true)}>
                                <Plus className="h-3.5 w-3.5" /> Apply Leave
                            </Button>
                        )}
                    </>
                }
            />

            <div className="space-y-4">
                <LeavesKpiAndFilters
                    view={view}
                    stats={stats}
                    reportingPermission={reportingPermission}
                    reportingTeamCount={reportingTeamCount}
                    personalQuotas={personalQuotas}
                    filters={filters}
                    search={search}
                    onSearchChange={setSearch}
                    employees={employees}
                    leaveTypes={leaveTypes}
                    selectedIdsCount={selectedIds.length}
                    showBulkSelection={showBulkSelection}
                    canBulkStatus={canBulkStatus}
                    canBulkDelete={canBulkDelete}
                    hasActiveFilters={hasActiveFilters}
                    onApplyFilter={applyFilter}
                    onClearAllFilters={clearAllFilters}
                    onRunBulkAction={(action) => {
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
                    }}
                    onClearSelection={() => setSelectedIds([])}
                />

                {view === 'calendar' && (
                    <LeavesCalendarCard
                        year={year}
                        month={month}
                        todayStr={todayStr}
                        holidaySet={holidaySet}
                        calendarLeaves={calendarLeaves}
                        rows={leaves.data}
                        onApplyFilter={applyFilter}
                        onOpenDetails={openDetailsDrawer}
                    />
                )}

                <LeavesTable
                    leaves={leaves}
                    perPage={filters.per_page}
                    sortCol={sortCol}
                    sortDir={sortDir}
                    selectedIds={selectedIds}
                    showBulkSelection={showBulkSelection}
                    hasActiveFilters={hasActiveFilters}
                    canAddLeave={canAddLeave}
                    onToggleSort={(col) => {
                        const nextDir = sortCol === col ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc';
                        applyFilter({ sort: col, dir: nextDir, page: 1 });
                    }}
                    onToggleSelect={(id) =>
                        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
                    }
                    onToggleSelectAll={() => {
                        const allOnPage = leaves.data.length > 0 && leaves.data.every((r) => selectedIds.includes(r.id));
                        if (allOnPage) {
                            const pageIds = new Set(leaves.data.map((r) => r.id));
                            setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
                        } else {
                            setSelectedIds(Array.from(new Set([...selectedIds, ...leaves.data.map((r) => r.id)])));
                        }
                    }}
                    onOpenCreate={() => setCreateOpen(true)}
                    onClearAllFilters={clearAllFilters}
                    onOpenDetails={openDetailsDrawer}
                    onOpenEdit={setEditRow}
                    onPreApprove={runPreApprove}
                    onRequestApprove={(t) => {
                        setDecisionNote('');
                        setApproveTarget(t);
                    }}
                    onRequestReject={(t) => {
                        setDecisionNote('');
                        setRejectTarget(t);
                    }}
                    onRequestDelete={setDeleteTarget}
                    onPerPageChange={(size) => applyFilter({ per_page: size, page: 1 })}
                />
            </div>

            <LeaveApplyEditDrawers
                createOpen={createOpen}
                onCreateOpenChange={setCreateOpen}
                editRow={editRow}
                onEditRowChange={setEditRow}
                authUserId={authUserId}
                authUserName={authUserName}
                canAssignOthers={canAssignOthers}
                canApprove={Boolean(can?.approve)}
                canManageLeaveSettings={Boolean(can?.manage_leave_settings)}
                todayStr={todayStr}
                holidaySet={holidaySet}
                employees={employees}
                leaveTypes={leaveTypes}
                onAttachmentRemoved={removeAttachment}
            />

            <LeaveDetailsDrawer
                detailRow={detailRow}
                onClose={() => setDetailRow(null)}
                relatedItems={relatedItems}
                relatedPendingCount={relatedPendingCount}
                loadingRelated={loadingRelated}
                onPreApprove={runPreApprove}
                onRequestApprove={(t) => {
                    setDecisionNote('');
                    setApproveTarget(t);
                }}
                onRequestReject={(t) => {
                    setDecisionNote('');
                    setRejectTarget(t);
                }}
                onRequestDelete={setDeleteTarget}
            />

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
                                if (detailRow?.group_token) loadRelatedGroup(detailRow.group_token);
                            },
                        },
                    );
                }}
            >
                <Textarea placeholder="Optional approval note..." value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} />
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
                                if (detailRow?.group_token) loadRelatedGroup(detailRow.group_token);
                            },
                        },
                    );
                }}
            >
                <Textarea placeholder="Reason for rejection (optional)..." value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} />
            </ConfirmDialog>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(o) => !o && setDeleteTarget(null)}
                title={deleteTarget?.scope === 'group' ? 'Delete entire multi-day leave request?' : 'Delete leave record?'}
                description={deleteTarget ? `Remove ${deleteTarget.employee}'s ${deleteTarget.summary}?` : ''}
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleteTarget) return;
                    router.delete(`/leaves/${deleteTarget.id}`, {
                        data: { scope: deleteTarget.scope },
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.error('Leave record deleted.');
                            if (deleteTarget.scope === 'group') setDetailRow(null);
                            else if (detailRow?.group_token) loadRelatedGroup(detailRow.group_token);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
