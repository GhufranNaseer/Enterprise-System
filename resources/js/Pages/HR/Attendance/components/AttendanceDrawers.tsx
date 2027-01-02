import { Link, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Download,
    ExternalLink,
    Fingerprint,
    MapPin,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MultiSelect } from '@/components/ui/multi-select';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    formatSourceLabel,
    MONTHS,
    type AttendanceOptions,
    type DayDetail,
    type DayDetailEntry,
} from '../types';

export interface EditablePunch {
    id: number;
    user_id: number;
    shift_id: number | null;
    date: string;
    clock_in: string;
    clock_out: string;
    working_from: string;
    late: boolean;
    half_day: boolean;
    edit_reason?: string;
}

export function AttendanceMarkAndBulkDrawers({
    markOpen,
    onMarkOpenChange,
    editingPunch,
    preset,
    bulkOpen,
    onBulkOpenChange,
    importOpen,
    onImportOpenChange,
    month,
    year,
    yearOptions,
    options,
    defaultShiftId,
    defaultStart,
    defaultEnd,
    onSaved,
}: {
    markOpen: boolean;
    onMarkOpenChange: (o: boolean) => void;
    editingPunch: EditablePunch | null;
    preset: { userId?: number; date?: string } | null;
    bulkOpen: boolean;
    onBulkOpenChange: (o: boolean) => void;
    importOpen: boolean;
    onImportOpenChange: (o: boolean) => void;
    month: number;
    year: number;
    yearOptions: number[];
    options: AttendanceOptions;
    defaultShiftId: string;
    defaultStart: string;
    defaultEnd: string;
    onSaved?: () => void;
}) {
    const todayYmd = new Date().toISOString().slice(0, 10);

    const markForm = useForm({
        user_id: options.employees[0]?.id ? String(options.employees[0].id) : '',
        shift_id: defaultShiftId,
        date: todayYmd,
        clock_in_time: defaultStart,
        clock_out_time: defaultEnd,
        working_from: 'office',
        auto_detect_flags: false,
        late: false,
        half_day: false,
        overwrite_attendance: false,
        edit_reason: '',
    });

    const bulkForm = useForm({
        user_ids: [] as number[],
        mark_as: 'attendance' as 'attendance' | 'leave',
        mark_by: 'date_range' as 'date_range' | 'month',
        month,
        year,
        leave_type_id: options.leaveTypes[0]?.id ? String(options.leaveTypes[0].id) : '',
        leave_duration: 'single' as 'single' | 'half day',
        start_date: todayYmd,
        end_date: todayYmd,
        shift_id: defaultShiftId,
        clock_in_time: defaultStart,
        clock_out_time: defaultEnd,
        working_from: 'office',
        late: false,
        half_day: false,
        overwrite_attendance: false,
    });

    const importForm = useForm<{ file: File | null }>({ file: null });

    useEffect(() => {
        if (!markOpen) return;
        markForm.clearErrors();
        if (editingPunch) {
            markForm.setData({
                user_id: String(editingPunch.user_id),
                shift_id: editingPunch.shift_id ? String(editingPunch.shift_id) : '',
                date: editingPunch.date,
                clock_in_time: editingPunch.clock_in || defaultStart,
                clock_out_time: editingPunch.clock_out || '',
                working_from: editingPunch.working_from || 'office',
                auto_detect_flags: false,
                late: editingPunch.late,
                half_day: editingPunch.half_day,
                overwrite_attendance: false,
                edit_reason: editingPunch.edit_reason || '',
            });
        } else {
            markForm.setData({
                user_id: preset?.userId ? String(preset.userId) : options.employees[0]?.id ? String(options.employees[0].id) : '',
                shift_id: defaultShiftId,
                date: preset?.date ?? todayYmd,
                clock_in_time: defaultStart,
                clock_out_time: defaultEnd,
                working_from: 'office',
                auto_detect_flags: false,
                late: false,
                half_day: false,
                overwrite_attendance: false,
                edit_reason: '',
            });
        }
    }, [markOpen, editingPunch, preset]);

    const submitMark = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingPunch) {
            markForm.put(`/attendance/${editingPunch.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    onMarkOpenChange(false);
                    toast.success('Attendance updated.');
                    onSaved?.();
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update attendance.'),
            });
        } else {
            markForm.post('/attendance', {
                preserveScroll: true,
                onSuccess: () => {
                    onMarkOpenChange(false);
                    toast.success('Attendance marked.');
                    onSaved?.();
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to mark attendance.'),
            });
        }
    };

    const toggleBulkUser = (id: number) => {
        const exists = bulkForm.data.user_ids.includes(id);
        bulkForm.setData('user_ids', exists ? bulkForm.data.user_ids.filter((u) => u !== id) : [...bulkForm.data.user_ids, id]);
    };

    return (
        <>
            <ActionDrawer
                open={markOpen}
                onOpenChange={onMarkOpenChange}
                title={editingPunch ? 'Edit Attendance Record' : 'Mark Attendance'}
                description="Times are recorded in company timezone (Asia/Karachi PKT) with full audit logging."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onMarkOpenChange(false)}>Cancel</Button>
                        <Button type="submit" form="attendance-mark-form" disabled={markForm.processing}>
                            {markForm.processing ? 'Saving...' : editingPunch ? 'Update Attendance' : 'Save Attendance'}
                        </Button>
                    </>
                }
            >
                <form id="attendance-mark-form" onSubmit={submitMark} className="space-y-4">
                    {!editingPunch && (
                        <div className="space-y-1.5">
                            <Label required>Employee</Label>
                            <Combobox
                                value={markForm.data.user_id}
                                onValueChange={(v) => markForm.setData('user_id', v)}
                                options={options.employees.map((emp) => ({
                                    value: String(emp.id),
                                    label: emp.name,
                                    sublabel: emp.code,
                                    avatar: emp.image_url,
                                    initials: emp.initials,
                                }))}
                                placeholder="Choose employee..."
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Date</Label>
                            <DatePicker value={markForm.data.date} onStringChange={(ymd) => markForm.setData('date', ymd)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Employee Shift</Label>
                            <Select value={markForm.data.shift_id || 'auto'} onValueChange={(v) => markForm.setData('shift_id', v === 'auto' ? '' : v)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Auto / Default Shift" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="auto">Auto / Default Shift</SelectItem>
                                    {options.shifts.map((s) => (
                                        <SelectItem key={s.id} value={String(s.id)}>
                                            {s.name} ({s.office_start_time.slice(0, 5)} – {s.office_end_time.slice(0, 5)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Clock In (PKT)</Label>
                            <Input type="time" value={markForm.data.clock_in_time} onChange={(e) => markForm.setData('clock_in_time', e.target.value)} className="h-8 text-xs" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Clock Out (PKT)</Label>
                            <Input type="time" value={markForm.data.clock_out_time} onChange={(e) => markForm.setData('clock_out_time', e.target.value)} className="h-8 text-xs" />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Working From</Label>
                        <Select value={markForm.data.working_from} onValueChange={(v) => markForm.setData('working_from', v)}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="office">Office</SelectItem>
                                <SelectItem value="home">Work From Home</SelectItem>
                                <SelectItem value="other">Client Site / Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2 rounded-md border border-border bg-card p-3 text-xs">
                        {!editingPunch && (
                            <label className="flex items-center gap-2 cursor-pointer">
                                <Checkbox checked={markForm.data.auto_detect_flags} onCheckedChange={(c) => markForm.setData('auto_detect_flags', Boolean(c))} />
                                <span>Auto-calculate Late / Half-Day from shift grace rules</span>
                            </label>
                        )}
                        {!markForm.data.auto_detect_flags && (
                            <div className="flex flex-wrap gap-4 pt-1">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox checked={markForm.data.late} onCheckedChange={(c) => markForm.setData('late', Boolean(c))} />
                                    <span>Mark as Late</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox checked={markForm.data.half_day} onCheckedChange={(c) => markForm.setData('half_day', Boolean(c))} />
                                    <span>Mark as Half Day</span>
                                </label>
                            </div>
                        )}
                        {!editingPunch && (
                            <label className="flex items-center gap-2 pt-1 cursor-pointer text-amber-700 dark:text-amber-400">
                                <Checkbox checked={markForm.data.overwrite_attendance} onCheckedChange={(c) => markForm.setData('overwrite_attendance', Boolean(c))} />
                                <span>Overwrite existing attendance on this date</span>
                            </label>
                        )}
                    </div>

                    {editingPunch && (
                        <div className="space-y-1.5">
                            <Label>Adjustment Reason (Recorded in Audit Log)</Label>
                            <Textarea rows={2} value={markForm.data.edit_reason} onChange={(e) => markForm.setData('edit_reason', e.target.value)} />
                        </div>
                    )}
                </form>
            </ActionDrawer>

            <ActionDrawer
                open={bulkOpen}
                onOpenChange={onBulkOpenChange}
                title="Bulk Mark Attendance / Leave"
                description="Automatically skips public holidays, pre-joining dates, and weekly rest days."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onBulkOpenChange(false)}>Cancel</Button>
                        <Button type="submit" form="attendance-bulk-form" disabled={bulkForm.processing || bulkForm.data.user_ids.length === 0}>
                            {bulkForm.processing ? 'Applying...' : 'Apply Bulk Mark'}
                        </Button>
                    </>
                }
            >
                <form
                    id="attendance-bulk-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        bulkForm.post('/attendance/bulk-mark', {
                            preserveScroll: true,
                            onSuccess: () => {
                                onBulkOpenChange(false);
                                toast.success('Bulk mark applied.');
                            },
                            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Bulk mark failed.'),
                        });
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Mark Records As</Label>
                            <Select value={bulkForm.data.mark_as} onValueChange={(v) => bulkForm.setData('mark_as', v as 'attendance' | 'leave')}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="attendance">Attendance (Present)</SelectItem>
                                    <SelectItem value="leave">Approved Leave</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Mark Period By</Label>
                            <Select value={bulkForm.data.mark_by} onValueChange={(v) => bulkForm.setData('mark_by', v as 'date_range' | 'month')}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="date_range">Date Range</SelectItem>
                                    <SelectItem value="month">Entire Month</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label required>Employees ({bulkForm.data.user_ids.length} of {options.employees.length})</Label>
                            <button
                                type="button"
                                onClick={() =>
                                    bulkForm.setData(
                                        'user_ids',
                                        bulkForm.data.user_ids.length === options.employees.length ? [] : options.employees.map((e) => e.id),
                                    )
                                }
                                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                            >
                                {bulkForm.data.user_ids.length === options.employees.length ? 'Deselect All' : 'Select All'}
                            </button>
                        </div>
                        <MultiSelect
                            options={options.employees.map((emp) => ({
                                value: String(emp.id),
                                label: emp.name,
                                sublabel: emp.code || undefined,
                                avatar: emp.image_url,
                                initials: emp.initials,
                            }))}
                            value={bulkForm.data.user_ids.map(String)}
                            onChange={(vals) => bulkForm.setData('user_ids', vals.map(Number))}
                            placeholder="Select employees..."
                            searchPlaceholder="Search employee..."
                        />
                    </div>

                    {bulkForm.data.mark_by === 'month' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Month</Label>
                                <Select value={String(bulkForm.data.month)} onValueChange={(v) => bulkForm.setData('month', Number(v))}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {MONTHS.map((m, idx) => (
                                            <SelectItem key={m} value={String(idx + 1)}>{m}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Year</Label>
                                <Select value={String(bulkForm.data.year)} onValueChange={(v) => bulkForm.setData('year', Number(v))}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {yearOptions.map((y) => (
                                            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label required>Start Date</Label>
                                <DatePicker value={bulkForm.data.start_date} onStringChange={(ymd) => bulkForm.setData('start_date', ymd)} />
                            </div>
                            <div className="space-y-1.5">
                                <Label required>End Date</Label>
                                <DatePicker value={bulkForm.data.end_date} onStringChange={(ymd) => bulkForm.setData('end_date', ymd)} />
                            </div>
                        </div>
                    )}

                    {bulkForm.data.mark_as === 'leave' ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Leave Type</Label>
                                <Select value={bulkForm.data.leave_type_id} onValueChange={(v) => bulkForm.setData('leave_type_id', v)}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {options.leaveTypes.map((lt) => (
                                            <SelectItem key={lt.id} value={String(lt.id)}>{lt.type_name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Duration</Label>
                                <Select value={bulkForm.data.leave_duration} onValueChange={(v) => bulkForm.setData('leave_duration', v as 'single' | 'half day')}>
                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="single">Full Day</SelectItem>
                                        <SelectItem value="half day">Half Day</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label required>Clock In (PKT)</Label>
                                    <Input type="time" value={bulkForm.data.clock_in_time} onChange={(e) => bulkForm.setData('clock_in_time', e.target.value)} className="h-8 text-xs" />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Clock Out (PKT)</Label>
                                    <Input type="time" value={bulkForm.data.clock_out_time} onChange={(e) => bulkForm.setData('clock_out_time', e.target.value)} className="h-8 text-xs" />
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-4 text-xs">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox checked={bulkForm.data.late} onCheckedChange={(c) => bulkForm.setData('late', Boolean(c))} />
                                    <span>Late</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <Checkbox checked={bulkForm.data.half_day} onCheckedChange={(c) => bulkForm.setData('half_day', Boolean(c))} />
                                    <span>Half Day</span>
                                </label>
                            </div>
                        </>
                    )}

                    <label className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 cursor-pointer">
                        <Checkbox checked={bulkForm.data.overwrite_attendance} onCheckedChange={(c) => bulkForm.setData('overwrite_attendance', Boolean(c))} />
                        <span>Overwrite existing attendance/leave records in selected period</span>
                    </label>
                </form>
            </ActionDrawer>

            <ActionDrawer
                open={importOpen}
                onOpenChange={onImportOpenChange}
                title="Import Attendance CSV"
                description="Bulk upload attendance punches using employee email and Asia/Karachi local times."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onImportOpenChange(false)}>Cancel</Button>
                        <Button type="submit" form="attendance-import-form" disabled={importForm.processing || !importForm.data.file}>
                            {importForm.processing ? 'Importing...' : 'Import CSV'}
                        </Button>
                    </>
                }
            >
                <form
                    id="attendance-import-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        importForm.post('/attendance/import', {
                            forceFormData: true,
                            preserveScroll: true,
                            onSuccess: () => {
                                onImportOpenChange(false);
                                importForm.reset();
                                toast.success('Attendance CSV imported.');
                            },
                            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'CSV import failed.'),
                        });
                    }}
                    className="space-y-4"
                >
                    <Card className="p-3 text-xs space-y-2">
                        <p className="text-muted-foreground">
                            Columns: <code className="text-foreground">employee_email,date,clock_in,clock_out,working_from,late,half_day</code>
                        </p>
                        <a href="/attendance/import-template" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                            <Download className="h-3.5 w-3.5" /> Download Sample CSV Template
                        </a>
                    </Card>
                    <div className="space-y-1.5">
                        <Label required>CSV File</Label>
                        <Input type="file" accept=".csv,text/csv" onChange={(e) => importForm.setData('file', e.target.files?.[0] ?? null)} className="text-xs" />
                    </div>
                </form>
            </ActionDrawer>
        </>
    );
}

export function AttendanceDayDetailDrawer({
    open,
    onOpenChange,
    loading,
    dayDetail,
    canAdd,
    onAddAnother,
    onEditEntry,
    onDeleteEntry,
}: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    loading: boolean;
    dayDetail: DayDetail | null;
    canAdd: boolean;
    onAddAnother: (userId: number, dateStr: string) => void;
    onEditEntry: (entry: DayDetailEntry) => void;
    onDeleteEntry: (target: { id: number; label: string }) => void;
}) {
    return (
        <ActionDrawer
            open={open}
            onOpenChange={onOpenChange}
            title="Attendance Punch & Audit Details"
            description={dayDetail ? `${dayDetail.date_formatted} • Total: ${dayDetail.total_hours}` : undefined}
            footer={
                <>
                    <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
                    {dayDetail && canAdd && dayDetail.can_add_more && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                                onOpenChange(false);
                                onAddAnother(dayDetail.user_id, dayDetail.date);
                            }}
                        >
                            <Plus className="h-3.5 w-3.5" /> Add Another Punch
                        </Button>
                    )}
                </>
            }
        >
            {loading ? (
                <p className="text-xs text-muted-foreground">Loading attendance activity...</p>
            ) : dayDetail ? (
                <div className="space-y-4 text-xs">
                    <Card className="p-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar className="h-9 w-9">
                                {dayDetail.employee_image && <AvatarImage src={dayDetail.employee_image} alt={dayDetail.employee} />}
                                <AvatarFallback>{dayDetail.employee_initials}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-semibold truncate">{dayDetail.employee}</span>
                                    {dayDetail.employee_profile_id && (
                                        <Link href={`/employees/${dayDetail.employee_profile_id}`} className="text-muted-foreground hover:text-primary">
                                            <ExternalLink className="h-3.5 w-3.5" />
                                        </Link>
                                    )}
                                </div>
                                <div className="text-muted-foreground truncate">
                                    {dayDetail.employee_code} • {dayDetail.designation} • {dayDetail.department}
                                </div>
                            </div>
                        </div>
                        <Badge variant="secondary" className="text-xs tabular-nums shrink-0">{dayDetail.total_hours}</Badge>
                    </Card>

                    <div className="space-y-2.5">
                        <h4 className="font-semibold text-foreground">Recorded Punches ({dayDetail.entries.length})</h4>
                        {dayDetail.entries.map((entry) => (
                            <Card key={entry.id} className="p-3.5 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-foreground border border-border">
                                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.shift_color }} />
                                            {entry.shift}
                                        </span>
                                        {entry.late && <Badge variant="warning">Late</Badge>}
                                        {entry.half_day && <Badge variant="danger">Half Day</Badge>}
                                        {!entry.late && !entry.half_day && <Badge variant="success">On-Time</Badge>}
                                    </div>
                                    <div className="inline-flex items-center gap-1">
                                        {entry.can_edit && (
                                            <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => onEditEntry(entry)}>
                                                <Pencil className="h-3 w-3" /> Edit
                                            </Button>
                                        )}
                                        {entry.can_delete && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="h-7 text-xs text-destructive"
                                                onClick={() => onDeleteEntry({ id: entry.id, label: `${dayDetail.employee} on ${dayDetail.date_formatted}` })}
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 rounded-md bg-muted/40 p-2.5">
                                    <div>
                                        <div className="text-[10px] uppercase text-muted-foreground">Clock In (PKT)</div>
                                        <div className="mt-0.5 font-semibold tabular-nums text-foreground">{entry.clock_in_label}</div>
                                        {entry.clock_in_ip && <div className="text-[10px] font-mono text-muted-foreground">{entry.clock_in_ip}</div>}
                                    </div>
                                    <div>
                                        <div className="text-[10px] uppercase text-muted-foreground">Clock Out (PKT)</div>
                                        <div className={`mt-0.5 font-semibold tabular-nums ${entry.not_clocked_out ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                                            {entry.clock_out_label}
                                        </div>
                                        {entry.clock_out_ip && <div className="text-[10px] font-mono text-muted-foreground">{entry.clock_out_ip}</div>}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                    <span className="inline-flex items-center gap-1 capitalize">
                                        {entry.is_biometric && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />}
                                        Source: {formatSourceLabel(entry.source, entry.is_biometric)} • Location: {entry.working_from}
                                    </span>
                                    <span className="font-medium text-foreground">Duration: {entry.duration}</span>
                                </div>

                                {entry.latitude !== null && entry.longitude !== null && (
                                    <a
                                        href={`https://www.google.com/maps?q=${entry.latitude},${entry.longitude}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                                    >
                                        <MapPin className="h-3 w-3" /> Show GPS Location on Map
                                    </a>
                                )}
                            </Card>
                        ))}
                    </div>

                    {dayDetail.audit_logs.length > 0 && (
                        <div className="space-y-2">
                            <h4 className="font-semibold text-foreground">Audit &amp; Biometric Sync Trail ({dayDetail.audit_logs.length})</h4>
                            <div className="space-y-1.5">
                                {dayDetail.audit_logs.map((log) => (
                                    <div key={log.id} className="rounded-md border border-border bg-card p-2.5 space-y-1 text-[11px]">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <Badge variant={log.action === 'created' ? 'success' : log.action === 'deleted' ? 'danger' : 'info'} className="capitalize text-[10px]">
                                                    {log.action}
                                                </Badge>
                                                <span className="font-medium text-foreground">{log.performed_by}</span>
                                                {log.device_sn && <span className="font-mono text-[10px] text-muted-foreground">(SN: {log.device_sn})</span>}
                                            </div>
                                            <span className="text-[10px] text-muted-foreground">{log.created_at}</span>
                                        </div>
                                        {log.changes && log.changes.length > 0 && (
                                            <div className="space-y-0.5 pt-0.5">
                                                {log.changes.map((c, i) => (
                                                    <div key={`${c.field}-${i}`} className="flex flex-wrap items-center gap-1 text-[10px]">
                                                        <span className="font-semibold">{c.field}:</span>
                                                        <span className="text-rose-600">{c.old}</span>
                                                        <ArrowRight className="h-2.5 w-2.5" />
                                                        <span className="text-emerald-600">{c.new}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {log.reason && log.reason !== '—' && <div className="text-muted-foreground">{log.reason}</div>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : null}
        </ActionDrawer>
    );
}
