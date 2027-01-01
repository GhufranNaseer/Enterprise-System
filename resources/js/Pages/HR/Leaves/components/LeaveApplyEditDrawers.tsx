import { Link, router, useForm } from '@inertiajs/react';
import { FileText, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toYmd, type LeaveRow, type LeavesPageProps, type QuotaCard } from '../types';

export function LeaveApplyEditDrawers({
    createOpen,
    onCreateOpenChange,
    editRow,
    onEditRowChange,
    authUserId,
    authUserName,
    canAssignOthers,
    canApprove,
    canManageLeaveSettings,
    todayStr,
    holidaySet,
    employees,
    leaveTypes,
    onAttachmentRemoved,
}: {
    createOpen: boolean;
    onCreateOpenChange: (o: boolean) => void;
    editRow: LeaveRow | null;
    onEditRowChange: (row: LeaveRow | null) => void;
    authUserId: string;
    authUserName: string;
    canAssignOthers: boolean;
    canApprove: boolean;
    canManageLeaveSettings: boolean;
    todayStr: string;
    holidaySet: Set<string>;
    employees: LeavesPageProps['employees'];
    leaveTypes: LeavesPageProps['leaveTypes'];
    onAttachmentRemoved: (leaveId: number, attachmentId: number) => void;
}) {
    const [quotas, setQuotas] = useState<QuotaCard[]>([]);
    const [loadingQuotas, setLoadingQuotas] = useState(false);
    const [editUploads, setEditUploads] = useState<File[]>([]);
    const [editSubmitting, setEditSubmitting] = useState(false);

    const form = useForm({
        user_id: !canAssignOthers && authUserId ? authUserId : '',
        leave_type_id: '',
        duration: 'single',
        leave_date: todayStr,
        multi_start_date: todayStr,
        multi_end_date: todayStr,
        status: 'pending',
        reason: '',
        uploads: [] as File[],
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
        if (!createOpen) return;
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
    }, [createOpen]);

    useEffect(() => {
        if (!editRow) return;
        setEditUploads([]);
        editForm.clearErrors();
        const mappedDuration =
            editRow.duration === 'half day'
                ? editRow.half_day_type === 'second_half'
                    ? 'second_half'
                    : 'first_half'
                : 'single';
        editForm.setData({
            leave_type_id: String(editRow.leave_type_id),
            leave_date: editRow.leave_date,
            duration: mappedDuration,
            status: editRow.status,
            reason: editRow.reason,
            reject_reason: editRow.reject_reason ?? '',
        });
    }, [editRow]);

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

    const multiDayPreview = useMemo(() => {
        if (form.data.duration !== 'multiple' || !form.data.multi_start_date || !form.data.multi_end_date) {
            return null;
        }
        const start = new Date(`${form.data.multi_start_date}T00:00:00`);
        const end = new Date(`${form.data.multi_end_date}T00:00:00`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
            return { invalid: true, workingDays: 0, skippedHolidays: 0 };
        }
        let workingDays = 0;
        let skippedHolidays = 0;
        let calendarDays = 0;
        const cursor = new Date(start);
        while (cursor <= end && calendarDays < 370) {
            calendarDays++;
            if (holidaySet.has(toYmd(cursor))) {
                skippedHolidays++;
            } else {
                workingDays++;
            }
            cursor.setDate(cursor.getDate() + 1);
        }
        return { invalid: false, workingDays, skippedHolidays };
    }, [form.data.duration, form.data.multi_start_date, form.data.multi_end_date, holidaySet]);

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
                    onCreateOpenChange(false);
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

    const submitEdit = () => {
        if (!editRow) return;
        setEditSubmitting(true);
        router.post(
            `/leaves/${editRow.id}`,
            { _method: 'PUT', ...editForm.data, uploads: editUploads },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    onEditRowChange(null);
                    setEditUploads([]);
                    toast.success('Leave request updated.');
                },
                onError: (errs) => toast.error(String(Object.values(errs)[0] ?? 'Failed to update leave.')),
                onFinish: () => setEditSubmitting(false),
            },
        );
    };

    const visibleQuotaCards = quotas.filter((q) => q.show_counter_on_create);

    return (
        <>
            <ActionDrawer
                open={createOpen}
                onOpenChange={onCreateOpenChange}
                title={canAssignOthers ? 'Apply / Assign Leave' : 'Apply for Leave'}
                description="Select leave type, duration, dates, and attach any supporting documents."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onCreateOpenChange(false)}>Cancel</Button>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" disabled={form.processing} onClick={() => submitCreate(true)}>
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
                                    onValueChange={(v) => form.setData((prev) => ({ ...prev, user_id: v, leave_type_id: '' }))}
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
                                <div className="flex h-8 items-center rounded-md border border-border bg-muted/50 px-2.5 text-xs font-medium text-foreground">
                                    {authUserName}
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label required>Leave Type</Label>
                                {canManageLeaveSettings && (
                                    <Link href="/settings?tab=leave_types" className="text-[11px] font-medium text-primary hover:underline">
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
                        </div>
                    </div>

                    {loadingQuotas && <p className="text-[11px] text-muted-foreground">Loading employee leave balances...</p>}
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
                                            selected ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-border bg-card hover:bg-muted/40'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold">
                                            <span className="flex items-center gap-1.5 min-w-0">
                                                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: q.color }} />
                                                <span className="truncate">{q.name}</span>
                                            </span>
                                            <span className="text-[10px] font-normal text-muted-foreground">{q.paid ? 'Paid' : 'Unpaid'}</span>
                                        </div>
                                        <div className="mt-1 flex items-baseline justify-between">
                                            <span className="text-base font-bold tabular-nums">
                                                {q.remaining} <span className="text-[10px] font-normal text-muted-foreground">left</span>
                                            </span>
                                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                                {q.used}/{q.allocated} used
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: q.color }} />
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

                    {form.data.duration === 'multiple' ? (
                        <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label required>Start Date</Label>
                                    <DatePicker value={form.data.multi_start_date} onStringChange={(ymd) => form.setData('multi_start_date', ymd)} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label required>End Date</Label>
                                    <DatePicker value={form.data.multi_end_date} onStringChange={(ymd) => form.setData('multi_end_date', ymd)} />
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
                                                    ({multiDayPreview.skippedHolidays} holiday(s) automatically skipped)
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
                            <DatePicker value={form.data.leave_date} onStringChange={(ymd) => form.setData('leave_date', ymd)} />
                        </div>
                    )}

                    {canApprove && (
                        <div className="space-y-1.5">
                            <Label>Initial Status</Label>
                            <Select value={form.data.status} onValueChange={(v) => form.setData('status', v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">Pending Review</SelectItem>
                                    <SelectItem value="approved">Approved Immediately</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label required>Reason for Absence</Label>
                            <span className="text-[10px] tabular-nums text-muted-foreground">{form.data.reason.length}/2000</span>
                        </div>
                        <Textarea
                            value={form.data.reason}
                            maxLength={2000}
                            rows={3}
                            onChange={(e) => form.setData('reason', e.target.value)}
                            placeholder="Provide context or handover notes for this leave..."
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label>Supporting Documents (Optional)</Label>
                        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-card px-3 py-3 text-center text-xs text-muted-foreground hover:border-primary/50 hover:bg-muted/30">
                            <Upload className="h-4 w-4 text-muted-foreground" />
                            <span>
                                <span className="font-medium text-foreground">Click to attach files</span> (up to 10 MB each)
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
                                    <li key={`${file.name}-${idx}`} className="flex items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5 text-xs">
                                        <span className="flex items-center gap-1.5 truncate">
                                            <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                            <span className="truncate">{file.name}</span>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => form.setData('uploads', form.data.uploads.filter((_, i) => i !== idx))}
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

            <ActionDrawer
                open={Boolean(editRow)}
                onOpenChange={(o) => !o && onEditRowChange(null)}
                title={`Edit Leave — ${editRow?.employee ?? ''}`}
                description="Modify pending leave details or attach additional documents."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onEditRowChange(null)}>Cancel</Button>
                        <Button type="button" disabled={editSubmitting} onClick={submitEdit}>
                            {editSubmitting ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Leave Type</Label>
                        <Select value={editForm.data.leave_type_id} onValueChange={(v) => editForm.setData('leave_type_id', v)}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {leaveTypes.map((lt) => (
                                    <SelectItem key={lt.id} value={String(lt.id)}>{lt.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Date</Label>
                            <DatePicker value={editForm.data.leave_date} onStringChange={(ymd) => editForm.setData('leave_date', ymd)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Duration</Label>
                            <Select value={editForm.data.duration} onValueChange={(v) => editForm.setData('duration', v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="single">Full Day</SelectItem>
                                    <SelectItem value="first_half">Half Day (1st Half)</SelectItem>
                                    <SelectItem value="second_half">Half Day (2nd Half)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {canApprove && (
                        <div className="space-y-1.5">
                            <Label required>Status</Label>
                            <Select value={editForm.data.status} onValueChange={(v) => editForm.setData('status', v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="approved">Approved</SelectItem>
                                    <SelectItem value="rejected">Rejected</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label required>Reason</Label>
                        <Textarea value={editForm.data.reason} maxLength={2000} rows={3} onChange={(e) => editForm.setData('reason', e.target.value)} />
                    </div>

                    <div className="space-y-2 pt-1">
                        <Label>Supporting Attachments</Label>
                        {editRow && editRow.attachments.length > 0 && (
                            <ul className="space-y-1">
                                {editRow.attachments.map((att) => (
                                    <li key={att.id} className="flex items-center justify-between gap-2 rounded border border-border bg-card px-2.5 py-1.5 text-xs">
                                        <a href={att.download_url} className="flex items-center gap-1.5 truncate font-medium text-primary hover:underline">
                                            <FileText className="h-3.5 w-3.5 shrink-0" />
                                            <span className="truncate">{att.filename}</span>
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => onAttachmentRemoved(editRow.id, att.id)}
                                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:border-primary/50">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Attach additional files</span>
                            <input
                                type="file"
                                multiple
                                className="sr-only"
                                onChange={(e) => {
                                    const picked = e.target.files ? Array.from(e.target.files) : [];
                                    if (picked.length > 0) setEditUploads((prev) => [...prev, ...picked]);
                                    e.currentTarget.value = '';
                                }}
                            />
                        </label>
                    </div>
                </div>
            </ActionDrawer>
        </>
    );
}
