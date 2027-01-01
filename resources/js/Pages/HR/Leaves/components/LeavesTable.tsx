import { Link } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Check,
    Eye,
    Layers,
    MoreHorizontal,
    Paperclip,
    Pencil,
    ShieldCheck,
    Trash2,
    X,
} from 'lucide-react';
import { useId } from 'react';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { statusVariant, type DecisionTarget, type LeaveRow, type LeavesPageProps, type SortKey } from '../types';

export function LeavesTable({
    leaves,
    perPage,
    sortCol,
    sortDir,
    selectedIds,
    showBulkSelection,
    hasActiveFilters,
    canAddLeave,
    onToggleSort,
    onToggleSelect,
    onToggleSelectAll,
    onOpenCreate,
    onClearAllFilters,
    onOpenDetails,
    onOpenEdit,
    onPreApprove,
    onRequestApprove,
    onRequestReject,
    onRequestDelete,
    onPerPageChange,
}: {
    leaves: LeavesPageProps['leaves'];
    perPage: number;
    sortCol: SortKey;
    sortDir: 'asc' | 'desc';
    selectedIds: number[];
    showBulkSelection: boolean;
    hasActiveFilters: boolean;
    canAddLeave: boolean;
    onToggleSort: (col: SortKey) => void;
    onToggleSelect: (id: number) => void;
    onToggleSelectAll: () => void;
    onOpenCreate: () => void;
    onClearAllFilters: () => void;
    onOpenDetails: (row: LeaveRow) => void;
    onOpenEdit: (row: LeaveRow) => void;
    onPreApprove: (id: number, scope: 'group' | 'single') => void;
    onRequestApprove: (target: DecisionTarget) => void;
    onRequestReject: (target: DecisionTarget) => void;
    onRequestDelete: (target: DecisionTarget) => void;
    onPerPageChange: (size: number) => void;
}) {
    const captionId = useId();
    const allOnPageSelected = leaves.data.length > 0 && leaves.data.every((r) => selectedIds.includes(r.id));

    const renderSortHeader = (col: SortKey, label: string) => {
        const isSorted = sortCol === col;
        const ariaSort = isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined;
        return (
            <th scope="col" aria-sort={ariaSort} className="p-0">
                <button
                    type="button"
                    onClick={() => onToggleSort(col)}
                    className="flex min-h-9 w-full items-center gap-1 px-3.5 py-2.5 text-left text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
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

    if (leaves.data.length === 0) {
        return (
            <EmptyState
                title="No leave requests matched"
                description={
                    hasActiveFilters
                        ? 'No leave records match your active filters. Try clearing or adjusting your filters.'
                        : 'No leave requests have been recorded yet.'
                }
                actionLabel={hasActiveFilters ? 'Clear Filters' : canAddLeave ? 'Apply Leave' : undefined}
                onAction={hasActiveFilters ? onClearAllFilters : canAddLeave ? onOpenCreate : undefined}
            />
        );
    }

    return (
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
                                        onCheckedChange={onToggleSelectAll}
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
                                <tr key={row.id} className={`transition-colors hover:bg-muted/30 ${isChecked ? 'bg-primary/5' : ''}`}>
                                    {showBulkSelection && (
                                        <td className="px-3.5 py-2.5 align-middle">
                                            <Checkbox
                                                checked={isChecked}
                                                onCheckedChange={() => onToggleSelect(row.id)}
                                                aria-label={`Select leave for ${row.employee}`}
                                            />
                                        </td>
                                    )}

                                    <td className="px-3.5 py-2.5 align-middle">
                                        <div className="flex items-center gap-2.5">
                                            <Avatar className="h-7 w-7">
                                                {row.employee_image && <AvatarImage src={row.employee_image} alt={row.employee} />}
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
                                                        <span className="font-medium text-foreground truncate">{row.employee}</span>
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

                                    <td className="px-3.5 py-2.5 align-middle">
                                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={() => onOpenDetails(row)}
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
                                                    onClick={() => onOpenDetails(row)}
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
                                                    <span className="truncate" title={row.reason}>{row.reason}</span>
                                                </>
                                            )}
                                        </div>
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                        {row.is_multiple ? (
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-medium text-foreground">Multiple</span>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenDetails(row)}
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
                                                    {row.half_day_type === 'second_half' ? '2nd Half' : '1st Half'}
                                                </Badge>
                                            </div>
                                        ) : (
                                            <span className="capitalize text-muted-foreground">{row.duration}</span>
                                        )}
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                        {row.is_multiple ? (
                                            <div className="flex items-center gap-1.5">
                                                <Badge
                                                    variant={row.pending_in_group > 0 ? 'warning' : statusVariant(row.status)}
                                                    className="capitalize"
                                                >
                                                    {row.pending_in_group > 0 ? `${row.pending_in_group} Pending` : row.status}
                                                </Badge>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenDetails(row)}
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
                                                {row.status === 'pending' && row.manager_status_permission === 'pre-approve' && (
                                                    <Badge variant="info" className="text-[10px] gap-0.5">
                                                        <ShieldCheck className="h-2.5 w-2.5" /> Pre-Approved
                                                    </Badge>
                                                )}
                                            </div>
                                        )}
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle">
                                        {row.approver && row.approver !== '—' ? (
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6">
                                                    {row.approver_image && <AvatarImage src={row.approver_image} alt={row.approver} />}
                                                    <AvatarFallback className="text-[9px]">{row.approver_initials}</AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="truncate font-medium text-foreground">{row.approver}</div>
                                                    {row.approver_designation && (
                                                        <div className="truncate text-[10px] text-muted-foreground">{row.approver_designation}</div>
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground">—</span>
                                        )}
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                        <span className="inline-flex items-center gap-1.5 font-medium">
                                            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: row.leave_color }} />
                                            <span>{row.leave_type}</span>
                                        </span>
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
                                        <Badge variant={row.paid ? 'success' : 'secondary'}>{row.paid ? 'Yes' : 'No'}</Badge>
                                    </td>

                                    <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                                        <div className="inline-flex items-center justify-end gap-1">
                                            {row.can_approve && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-emerald-600 hover:bg-emerald-500/10"
                                                    onClick={() => onRequestApprove({ id: row.id, employee: row.employee, summary: summaryLabel, scope: 'group' })}
                                                >
                                                    <Check className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                            {row.can_pre_approve && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-sky-600 hover:bg-sky-500/10"
                                                    onClick={() => onPreApprove(row.id, 'group')}
                                                >
                                                    <ShieldCheck className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                            {row.can_reject && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-red-600 hover:bg-red-500/10"
                                                    onClick={() => onRequestReject({ id: row.id, employee: row.employee, summary: summaryLabel, scope: 'group' })}
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </Button>
                                            )}

                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.employee}'s leave`}>
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onSelect={() => onOpenDetails(row)}>
                                                        <Eye />
                                                        {row.is_multiple ? `View Related Leaves (${row.multiple_count})` : 'View Details'}
                                                    </DropdownMenuItem>
                                                    {row.can_edit && (
                                                        <DropdownMenuItem onSelect={() => onOpenEdit(row)}>
                                                            <Pencil /> Edit
                                                        </DropdownMenuItem>
                                                    )}
                                                    {row.can_pre_approve && (
                                                        <DropdownMenuItem onSelect={() => onPreApprove(row.id, 'group')} className="text-sky-600">
                                                            <ShieldCheck /> Pre-Approve
                                                        </DropdownMenuItem>
                                                    )}
                                                    {row.can_approve && (
                                                        <DropdownMenuItem
                                                            onSelect={() => onRequestApprove({ id: row.id, employee: row.employee, summary: summaryLabel, scope: 'group' })}
                                                            className="text-emerald-600"
                                                        >
                                                            <Check /> Approve
                                                        </DropdownMenuItem>
                                                    )}
                                                    {row.can_reject && (
                                                        <DropdownMenuItem
                                                            onSelect={() => onRequestReject({ id: row.id, employee: row.employee, summary: summaryLabel, scope: 'group' })}
                                                            className="text-amber-600"
                                                        >
                                                            <X /> Reject
                                                        </DropdownMenuItem>
                                                    )}
                                                    {row.can_delete && (
                                                        <>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    onRequestDelete({
                                                                        id: row.id,
                                                                        employee: row.employee,
                                                                        summary: summaryLabel,
                                                                        scope: row.is_multiple ? 'group' : 'single',
                                                                    })
                                                                }
                                                                className="text-destructive focus:text-destructive"
                                                            >
                                                                <Trash2 /> {row.is_multiple ? 'Delete Request' : 'Delete'}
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
                                        {row.employee_image && <AvatarImage src={row.employee_image} alt={row.employee} />}
                                        <AvatarFallback>{row.employee_initials}</AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-foreground truncate">{row.employee}</div>
                                        <div className="text-[11px] text-muted-foreground truncate">
                                            {row.leave_type} • {row.leave_date_label}
                                            {row.end_date_label ? ` → ${row.end_date_label}` : ''}
                                        </div>
                                    </div>
                                </div>
                                <Badge variant={statusVariant(row.status)} className="capitalize">{row.status}</Badge>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                                <span className="text-[11px] text-muted-foreground">Paid: {row.paid ? 'Yes' : 'No'}</span>
                                <div className="flex items-center gap-1">
                                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => onOpenDetails(row)}>
                                        Details
                                    </Button>
                                    {row.can_approve && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-xs text-emerald-600"
                                            onClick={() => onRequestApprove({ id: row.id, employee: row.employee, summary: summaryLabel, scope: 'group' })}
                                        >
                                            Approve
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
                perPage={perPage}
                prevPageUrl={leaves.prev_page_url}
                nextPageUrl={leaves.next_page_url}
                label="leave requests"
                onPerPageChange={onPerPageChange}
            />
        </Card>
    );
}
