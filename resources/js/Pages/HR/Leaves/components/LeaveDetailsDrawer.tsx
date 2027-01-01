import { Link } from '@inertiajs/react';
import {
    Check,
    Download,
    ExternalLink,
    FileText,
    ShieldCheck,
    Trash2,
    X,
} from 'lucide-react';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { statusVariant, type DecisionTarget, type LeaveRow, type RelatedLeaveItem } from '../types';

export function LeaveDetailsDrawer({
    detailRow,
    onClose,
    relatedItems,
    relatedPendingCount,
    loadingRelated,
    onPreApprove,
    onRequestApprove,
    onRequestReject,
    onRequestDelete,
}: {
    detailRow: LeaveRow | null;
    onClose: () => void;
    relatedItems: RelatedLeaveItem[];
    relatedPendingCount: number;
    loadingRelated: boolean;
    onPreApprove: (id: number, scope: 'group' | 'single') => void;
    onRequestApprove: (target: DecisionTarget) => void;
    onRequestReject: (target: DecisionTarget) => void;
    onRequestDelete: (target: DecisionTarget) => void;
}) {
    return (
        <ActionDrawer
            open={Boolean(detailRow)}
            onOpenChange={(o) => !o && onClose()}
            size="lg"
            title={
                detailRow?.is_multiple
                    ? `Multi-Day Leave Request (${detailRow.multiple_count} Days)`
                    : 'Leave Request Details'
            }
            description={detailRow ? `${detailRow.employee} • ${detailRow.leave_type}` : undefined}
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
                        <Button type="button" variant="ghost" onClick={onClose}>
                            Close
                        </Button>
                        <div className="flex flex-wrap items-center gap-2">
                            {detailRow.can_pre_approve && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="text-sky-600 border-sky-500/40"
                                    onClick={() => onPreApprove(detailRow.id, 'group')}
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
                                    onClick={() =>
                                        onRequestReject({
                                            id: detailRow.id,
                                            employee: detailRow.employee,
                                            summary: detailRow.is_multiple
                                                ? `all pending days (${detailRow.leave_date_label} → ${detailRow.end_date_label})`
                                                : `${detailRow.leave_type} on ${detailRow.leave_date_label}`,
                                            scope: 'group',
                                        })
                                    }
                                >
                                    <X className="h-3.5 w-3.5" />
                                    {detailRow.is_multiple ? 'Reject All Pending' : 'Reject'}
                                </Button>
                            )}
                            {detailRow.can_approve && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                        onRequestApprove({
                                            id: detailRow.id,
                                            employee: detailRow.employee,
                                            summary: detailRow.is_multiple
                                                ? `all pending days (${detailRow.leave_date_label} → ${detailRow.end_date_label})`
                                                : `${detailRow.leave_type} on ${detailRow.leave_date_label}`,
                                            scope: 'group',
                                        })
                                    }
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
                    <Card className="p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Avatar className="h-9 w-9">
                                    {detailRow.employee_image && (
                                        <AvatarImage src={detailRow.employee_image} alt={detailRow.employee} />
                                    )}
                                    <AvatarFallback>{detailRow.employee_initials}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-sm font-semibold truncate">{detailRow.employee}</span>
                                        {detailRow.employee_profile_id && (
                                            <Link
                                                href={`/employees/${detailRow.employee_profile_id}`}
                                                className="text-muted-foreground hover:text-primary"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                            </Link>
                                        )}
                                    </div>
                                    <div className="text-xs text-muted-foreground truncate">
                                        {detailRow.employee_code} • {detailRow.designation} • {detailRow.department}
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
                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: detailRow.leave_color }} />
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
                                    <div className="mt-0.5 font-medium text-sky-600 dark:text-sky-400">Pre-Approved</div>
                                </div>
                            )}
                        </div>

                        {detailRow.reason && (
                            <div className="border-t border-border pt-2.5 text-xs">
                                <div className="text-[11px] font-medium text-muted-foreground">Reason for Leave</div>
                                <p className="mt-1 whitespace-pre-wrap text-foreground">{detailRow.reason}</p>
                            </div>
                        )}

                        {detailRow.approve_reason && (
                            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-xs">
                                <div className="font-semibold text-emerald-700 dark:text-emerald-400">Approval Note</div>
                                <p className="mt-0.5 text-foreground">{detailRow.approve_reason}</p>
                            </div>
                        )}

                        {detailRow.reject_reason && (
                            <div className="rounded-md border border-red-500/30 bg-red-500/5 p-2.5 text-xs">
                                <div className="font-semibold text-red-700 dark:text-red-400">Rejection Reason</div>
                                <p className="mt-0.5 text-foreground">{detailRow.reject_reason}</p>
                            </div>
                        )}
                    </Card>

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
                                                <div className="text-[10px] text-muted-foreground">{att.size}</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {att.url && (
                                                <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
                                                    <a href={att.url} target="_blank" rel="noreferrer">View</a>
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

                    {detailRow.is_multiple && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <h4 className="text-xs font-semibold text-foreground">Individual Days in This Request</h4>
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
                                        <div key={day.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                                            <div>
                                                <div className="font-medium tabular-nums text-foreground">
                                                    {day.leave_date_label}{' '}
                                                    <span className="text-muted-foreground font-normal">({day.weekday})</span>
                                                </div>
                                                {day.approver !== '—' && day.status !== 'pending' && (
                                                    <div className="text-[11px] text-muted-foreground">Reviewed by {day.approver}</div>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Badge variant={statusVariant(day.status)} className="capitalize">{day.status}</Badge>
                                                {day.status === 'pending' && day.manager_status_permission === 'pre-approve' && (
                                                    <Badge variant="info" className="text-[10px]">Pre-Approved</Badge>
                                                )}
                                                {day.can_pre_approve && (
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        className="text-sky-600"
                                                        onClick={() => onPreApprove(day.id, 'single')}
                                                    >
                                                        <ShieldCheck className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                {day.can_approve && (
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        className="text-emerald-600"
                                                        onClick={() =>
                                                            onRequestApprove({
                                                                id: day.id,
                                                                employee: day.employee,
                                                                summary: `${day.leave_type} on ${day.leave_date_label} (single day)`,
                                                                scope: 'single',
                                                            })
                                                        }
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                {day.can_reject && (
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        className="text-red-600"
                                                        onClick={() =>
                                                            onRequestReject({
                                                                id: day.id,
                                                                employee: day.employee,
                                                                summary: `${day.leave_type} on ${day.leave_date_label} (single day)`,
                                                                scope: 'single',
                                                            })
                                                        }
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                {day.can_delete && (
                                                    <Button
                                                        type="button"
                                                        size="icon-sm"
                                                        variant="ghost"
                                                        className="text-destructive"
                                                        onClick={() =>
                                                            onRequestDelete({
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
    );
}
