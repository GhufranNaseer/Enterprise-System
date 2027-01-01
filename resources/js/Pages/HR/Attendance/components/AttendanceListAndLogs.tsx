import { Link } from '@inertiajs/react';
import { ArrowRight, Eye, Fingerprint, Pencil, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    formatSourceLabel,
    type AttendanceRecord,
    type AuditLogRow,
    type PaginatedPayload,
} from '../types';

export function AttendanceListAndLogs({
    view,
    records,
    auditLogs,
    perPage,
    hasActiveFilters,
    onClearFilters,
    onOpenDayDetail,
    onOpenEdit,
    onRequestDelete,
    onPerPageChange,
}: {
    view: 'list' | 'audit_logs';
    records: PaginatedPayload<AttendanceRecord>;
    auditLogs: PaginatedPayload<AuditLogRow> | null;
    perPage: number;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    onOpenDayDetail: (userId: number, dateStr: string) => void;
    onOpenEdit: (rec: AttendanceRecord) => void;
    onRequestDelete: (target: { id: number; label: string }) => void;
    onPerPageChange: (pp: number) => void;
}) {
    if (view === 'audit_logs' && auditLogs) {
        return (
            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Attendance Audit Logs" tabIndex={0}>
                    <table className="w-full text-left text-xs">
                        <caption className="sr-only">Attendance biometric and manual audit trail</caption>
                        <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                            <tr>
                                <th scope="col" className="px-4 py-2.5">Employee</th>
                                <th scope="col" className="px-4 py-2.5">Attendance Date</th>
                                <th scope="col" className="px-4 py-2.5">Action</th>
                                <th scope="col" className="px-4 py-2.5">Source / Device SN</th>
                                <th scope="col" className="px-4 py-2.5">Field Changes</th>
                                <th scope="col" className="px-4 py-2.5">Reason</th>
                                <th scope="col" className="px-4 py-2.5">Performed By / Logged At</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {auditLogs.data.map((log) => (
                                <tr key={log.id} className="hover:bg-muted/30 align-top">
                                    <td className="px-4 py-2.5">
                                        <div className="flex items-center gap-2">
                                            <Avatar className="h-6 w-6">
                                                {log.employee_image && <AvatarImage src={log.employee_image} alt={log.employee} />}
                                                <AvatarFallback className="text-[9px]">{log.employee_initials}</AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <div className="font-medium text-foreground">{log.employee}</div>
                                                <div className="text-[10px] text-muted-foreground">
                                                    {log.employee_code} • {log.department}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        {log.attendance_date ? (
                                            <button
                                                type="button"
                                                onClick={() => onOpenDayDetail(log.user_id, log.attendance_date!)}
                                                className="font-medium text-primary hover:underline cursor-pointer"
                                            >
                                                {log.attendance_date_label}
                                            </button>
                                        ) : (
                                            <span>{log.attendance_date_label}</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <Badge
                                            variant={log.action === 'created' ? 'success' : log.action === 'deleted' ? 'danger' : 'info'}
                                            className="capitalize"
                                        >
                                            {log.action.replace('_', ' ')}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1 font-medium">
                                            {log.source === 'biometric' && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />}
                                            <span>{formatSourceLabel(log.source)}</span>
                                        </div>
                                        {log.device_sn && (
                                            <div className="text-[10px] font-mono text-muted-foreground">SN: {log.device_sn}</div>
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 min-w-[210px]">
                                        {log.changes && log.changes.length > 0 ? (
                                            <div className="space-y-1">
                                                {log.changes.map((c, idx) => (
                                                    <div key={`${c.field}-${idx}`} className="flex flex-wrap items-center gap-1 text-[11px]">
                                                        <span className="font-semibold text-foreground">{c.field}:</span>
                                                        <span className="rounded bg-rose-500/10 px-1 text-rose-700 dark:text-rose-300">{c.old}</span>
                                                        <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
                                                        <span className="rounded bg-emerald-500/10 px-1 text-emerald-700 dark:text-emerald-300">{c.new}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground text-[11px]">
                                                {log.action === 'created' ? 'Initial punch created' : '—'}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 max-w-[220px] text-muted-foreground">{log.reason}</td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <div className="font-medium text-foreground">{log.performed_by}</div>
                                        <div className="text-[10px] text-muted-foreground">
                                            {log.created_at}
                                            {log.ip_address ? ` • ${log.ip_address}` : ''}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <TablePagination
                    currentPage={auditLogs.current_page}
                    lastPage={auditLogs.last_page}
                    total={auditLogs.total}
                    perPage={perPage}
                    prevPageUrl={auditLogs.prev_page_url}
                    nextPageUrl={auditLogs.next_page_url}
                    label="audit log entries"
                    onPerPageChange={onPerPageChange}
                />
            </Card>
        );
    }

    if (records.data.length === 0) {
        return (
            <EmptyState
                title="No attendance records found"
                description="No check-in punches matched your selected month and filters."
                actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
                onAction={hasActiveFilters ? onClearFilters : undefined}
            />
        );
    }

    return (
        <Card className="overflow-hidden">
            <div className="overflow-x-auto" role="region" aria-label="Attendance List" tabIndex={0}>
                <table className="w-full text-left text-xs">
                    <caption className="sr-only">Attendance punches list</caption>
                    <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                        <tr>
                            <th scope="col" className="px-4 py-2.5">Employee</th>
                            <th scope="col" className="px-4 py-2.5">Date</th>
                            <th scope="col" className="px-4 py-2.5">Clock In</th>
                            <th scope="col" className="px-4 py-2.5">Clock Out</th>
                            <th scope="col" className="px-4 py-2.5">Duration</th>
                            <th scope="col" className="px-4 py-2.5">Shift</th>
                            <th scope="col" className="px-4 py-2.5">Source / Device</th>
                            <th scope="col" className="px-4 py-2.5">Flags</th>
                            <th scope="col" className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {records.data.map((r) => (
                            <tr key={r.id} className="hover:bg-muted/30">
                                <td className="px-4 py-2.5">
                                    <div className="flex items-center gap-2.5">
                                        <Avatar className="h-7 w-7">
                                            {r.employee_image && <AvatarImage src={r.employee_image} alt={r.employee} />}
                                            <AvatarFallback>{r.employee_initials}</AvatarFallback>
                                        </Avatar>
                                        <div>
                                            {r.employee_profile_id ? (
                                                <Link
                                                    href={`/employees/${r.employee_profile_id}`}
                                                    className="font-medium text-foreground hover:text-primary hover:underline"
                                                >
                                                    {r.employee}
                                                </Link>
                                            ) : (
                                                <span className="font-medium text-foreground">{r.employee}</span>
                                            )}
                                            <div className="text-[11px] text-muted-foreground">
                                                {r.employee_code} • {r.department}
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                    <button
                                        type="button"
                                        onClick={() => onOpenDayDetail(r.user_id, r.date)}
                                        className="font-medium text-foreground hover:text-primary hover:underline cursor-pointer"
                                    >
                                        {r.date_formatted}
                                    </button>
                                    <div className="text-[10px] text-muted-foreground">{r.weekday}</div>
                                </td>
                                <td className="px-4 py-2.5 tabular-nums font-medium whitespace-nowrap">{r.clock_in_label}</td>
                                <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">
                                    {r.clock_out_label ?? <span className="text-muted-foreground">Not Clocked Out</span>}
                                </td>
                                <td className="px-4 py-2.5 tabular-nums">{r.duration}</td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.shift_color }} />
                                        {r.shift}
                                    </span>
                                </td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1 font-medium">
                                        {r.is_biometric && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />}
                                        <span>{formatSourceLabel(r.source, r.is_biometric)}</span>
                                    </div>
                                    {r.device_or_ip && <div className="text-[10px] font-mono text-muted-foreground">{r.device_or_ip}</div>}
                                </td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                    <div className="flex gap-1">
                                        {r.late && <Badge variant="warning">Late</Badge>}
                                        {r.half_day && <Badge variant="danger">Half Day</Badge>}
                                        {!r.late && !r.half_day && <Badge variant="success">On-Time</Badge>}
                                    </div>
                                </td>
                                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            title="View punch & audit details"
                                            onClick={() => onOpenDayDetail(r.user_id, r.date)}
                                        >
                                            <Eye className="h-3.5 w-3.5" />
                                        </Button>
                                        {r.can_edit && (
                                            <Button variant="ghost" size="icon-sm" title="Edit attendance" onClick={() => onOpenEdit(r)}>
                                                <Pencil className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                        {r.can_delete && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                title="Delete attendance"
                                                className="text-destructive"
                                                onClick={() =>
                                                    onRequestDelete({
                                                        id: r.id,
                                                        label: `${r.employee} on ${r.date_formatted}`,
                                                    })
                                                }
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <TablePagination
                currentPage={records.current_page}
                lastPage={records.last_page}
                total={records.total}
                perPage={perPage}
                prevPageUrl={records.prev_page_url}
                nextPageUrl={records.next_page_url}
                label="attendance punches"
                onPerPageChange={onPerPageChange}
            />
        </Card>
    );
}
