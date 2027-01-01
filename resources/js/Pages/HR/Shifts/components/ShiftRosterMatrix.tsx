import { router, useForm } from '@inertiajs/react';
import { CalendarDays, ChevronLeft, ChevronRight, Search, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Switch } from '@/components/ui/switch';
import type { RosterCell, RosterDayHeader, RosterEmployeeRow, ShiftRow } from '../types';

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export function ShiftRosterMatrix({
    month,
    year,
    shifts,
    roster,
    filters,
    options,
    canManage,
    bulkOpen,
    onBulkOpenChange,
    weekStartFrom = '1',
}: {
    month: number;
    year: number;
    shifts: ShiftRow[];
    roster: {
        daysInMonth: number;
        dayHeaders: RosterDayHeader[];
        rosterRows: RosterEmployeeRow[];
        scheduledOverridesCount: number;
    };
    filters: { department_id: number | null; employee_id: number | null; search: string };
    options: {
        departments: Array<{ id: number; name: string }>;
        employees: Array<{ id: number; name: string; code: string; designation: string }>;
    };
    canManage: boolean;
    bulkOpen: boolean;
    onBulkOpenChange: (open: boolean) => void;
}) {
    const [search, setSearch] = useState(filters.search);
    const [cellTarget, setCellTarget] = useState<{
        emp: RosterEmployeeRow;
        header: RosterDayHeader;
        cell: RosterCell;
    } | null>(null);

    const cellForm = useForm({
        user_id: 0,
        date: '',
        shift_id: '',
        remarks: '',
    });

    const bulkForm = useForm({
        user_ids: [] as string[],
        shift_id: shifts[0] ? String(shifts[0].id) : '',
        assign_by: 'date_range' as 'date_range' | 'month',
        start_date: `${year}-${String(month).padStart(2, '0')}-01`,
        end_date: `${year}-${String(month).padStart(2, '0')}-${String(roster.daysInMonth).padStart(2, '0')}`,
        month,
        year,
        skip_holidays: true,
        remarks: '',
    });

    const applyFilter = (overrides: Record<string, string | number | null>) => {
        router.get(
            '/shifts',
            {
                tab: 'roster',
                month,
                year,
                department_id: filters.department_id,
                employee_id: filters.employee_id,
                search,
                ...overrides,
            },
            { preserveState: true, replace: true },
        );
    };

    const stepMonth = (delta: number) => {
        let m = month + delta;
        let y = year;
        if (m < 1) {
            m = 12;
            y -= 1;
        } else if (m > 12) {
            m = 1;
            y += 1;
        }
        applyFilter({ month: m, year: y });
    };

    const openCellEditor = (emp: RosterEmployeeRow, header: RosterDayHeader, cell: RosterCell) => {
        if (!canManage) return;
        setCellTarget({ emp, header, cell });
        cellForm.setData({
            user_id: emp.user_id,
            date: header.date,
            shift_id: cell.schedule_id && cell.shift_id ? String(cell.shift_id) : 'default',
            remarks: cell.remarks ?? '',
        });
    };

    const submitCell = (e: React.FormEvent) => {
        e.preventDefault();
        cellForm.transform((d) => ({
            ...d,
            shift_id: d.shift_id === 'default' ? null : Number(d.shift_id),
        }));
        cellForm.post('/shifts/roster', {
            preserveScroll: true,
            onSuccess: () => {
                setCellTarget(null);
                toast.success('Employee shift updated.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to assign shift.'),
        });
    };

    const submitBulk = (e: React.FormEvent) => {
        e.preventDefault();
        bulkForm.transform((d) => ({
            ...d,
            user_ids: d.user_ids.map(Number),
            shift_id: Number(d.shift_id),
        }));
        bulkForm.post('/shifts/roster/bulk', {
            preserveScroll: true,
            onSuccess: () => {
                onBulkOpenChange(false);
                toast.success('Bulk shift roster assigned.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to assign bulk roster.'),
        });
    };

    return (
        <div className="space-y-4">
            {/* Filter & Month Navigation Bar */}
            <Card className="p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-md border border-border bg-background">
                            <Button type="button" variant="ghost" size="icon-sm" onClick={() => stepMonth(-1)} aria-label="Previous month">
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <span className="px-3 text-xs font-semibold tabular-nums">
                                {MONTH_NAMES[month - 1]} {year}
                            </span>
                            <Button type="button" variant="ghost" size="icon-sm" onClick={() => stepMonth(1)} aria-label="Next month">
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>

                        <Select
                            value={filters.department_id ? String(filters.department_id) : 'all'}
                            onValueChange={(v) => applyFilter({ department_id: v === 'all' ? null : Number(v) })}
                        >
                            <SelectTrigger className="h-8 w-44 text-xs">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {options.departments.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <form
                            className="relative w-52"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ search });
                            }}
                        >
                            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search employee..."
                                className="h-8 pl-8 text-xs"
                            />
                        </form>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="outline">Employees: {roster.rosterRows.length}</Badge>
                        <Badge variant="secondary">Custom Overrides: {roster.scheduledOverridesCount}</Badge>
                        {canManage && (
                            <Button size="sm" variant="outline" onClick={() => onBulkOpenChange(true)} className="h-8 text-xs">
                                <Users className="mr-1.5 h-3.5 w-3.5" />
                                Bulk Assign Roster
                            </Button>
                        )}
                    </div>
                </div>
            </Card>

            {/* Monthly Shift Roster Matrix */}
            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Employee Monthly Shift Roster" tabIndex={0}>
                    <table className="w-full border-collapse text-xs">
                        <caption className="sr-only">Monthly employee shift schedule matrix</caption>
                        <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                            <tr>
                                <th scope="col" className="sticky left-0 z-10 min-w-[210px] border-r border-border bg-muted px-3 py-2 text-left font-semibold">
                                    Employee
                                </th>
                                {roster.dayHeaders.map((h) => (
                                    <th
                                        key={h.day}
                                        scope="col"
                                        className={`min-w-[42px] px-1 py-1.5 text-center font-medium tabular-nums ${
                                            h.is_today
                                                ? 'bg-primary/15 text-primary font-bold'
                                                : h.is_weekend
                                                ? 'bg-muted/80 text-muted-foreground'
                                                : ''
                                        }`}
                                    >
                                        <div>{h.day}</div>
                                        <div className="text-[10px] opacity-75">{h.weekday}</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {roster.rosterRows.map((emp) => (
                                <tr key={emp.user_id} className="hover:bg-muted/20">
                                    <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2">
                                        <div className="flex items-center gap-2">
                                            <Avatar className="h-7 w-7 shrink-0">
                                                {emp.image_url && <AvatarImage src={emp.image_url} alt={emp.name} />}
                                                <AvatarFallback className="text-[10px]">{emp.initials}</AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <div className="truncate font-medium text-foreground">{emp.name}</div>
                                                <div className="truncate text-[10px] text-muted-foreground">
                                                    {emp.employee_code} · {emp.department}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    {roster.dayHeaders.map((h) => {
                                        const cell = emp.days[h.day];
                                        const isScheduled = cell.type === 'scheduled' || cell.type === 'day_off_override';
                                        const badgeCls =
                                            cell.type === 'holiday'
                                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                                : cell.type === 'leave'
                                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                                : cell.type === 'weekly_off' || cell.type === 'day_off_override'
                                                ? 'bg-muted text-muted-foreground border-border'
                                                : isScheduled
                                                ? 'bg-primary/15 text-primary border-primary/40 font-semibold'
                                                : 'bg-background text-muted-foreground border-border/60';

                                        return (
                                            <td key={h.day} className="p-0.5 text-center">
                                                <button
                                                    type="button"
                                                    disabled={!canManage}
                                                    onClick={() => openCellEditor(emp, h, cell)}
                                                    title={`${h.date}: ${cell.shift_name} (${cell.timing})`}
                                                    className={`w-full rounded border px-1 py-1 text-[10px] leading-tight transition ${badgeCls} ${
                                                        canManage ? 'hover:ring-1 hover:ring-primary cursor-pointer' : 'cursor-default'
                                                    }`}
                                                >
                                                    {cell.label}
                                                </button>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Single Day Cell Assign Drawer */}
            <ActionDrawer
                open={Boolean(cellTarget)}
                onOpenChange={(o) => !o && setCellTarget(null)}
                size="sm"
                title={cellTarget ? `${cellTarget.emp.name} · ${cellTarget.header.date}` : 'Assign Shift'}
                description="Assign a specific shift or Day Off override for this date (synced with Attendance)."
                footer={
                    <div className="flex w-full items-center justify-between">
                        {cellTarget?.cell.schedule_id ? (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                    if (!cellTarget.cell.schedule_id) return;
                                    router.delete(`/shifts/roster/${cellTarget.cell.schedule_id}`, {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            setCellTarget(null);
                                            toast.info('Reset to default shift.');
                                        },
                                    });
                                }}
                            >
                                <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove Override
                            </Button>
                        ) : (
                            <span />
                        )}
                        <div className="flex gap-2">
                            <Button type="button" variant="ghost" onClick={() => setCellTarget(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" form="cell-roster-form" disabled={cellForm.processing}>
                                Save
                            </Button>
                        </div>
                    </div>
                }
            >
                <form id="cell-roster-form" onSubmit={submitCell} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label>Assigned Shift</Label>
                        <Select value={cellForm.data.shift_id} onValueChange={(v) => cellForm.setData('shift_id', v)}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="default">Company Default Shift (Clear Override)</SelectItem>
                                {shifts.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name} ({s.is_day_off ? 'Rest Day' : `${s.office_start_time}–${s.office_end_time}`})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label>Remarks (Optional)</Label>
                        <Input
                            value={cellForm.data.remarks}
                            onChange={(e) => cellForm.setData('remarks', e.target.value)}
                            placeholder="Reason for shift override..."
                        />
                    </div>
                </form>
            </ActionDrawer>

            {/* Bulk Assign Shift Roster Drawer */}
            <ActionDrawer
                open={bulkOpen}
                onOpenChange={onBulkOpenChange}
                title="Bulk Assign Shift Roster"
                description="Assign shifts or weekly Day Off schedules across multiple employees and dates."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onBulkOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="bulk-roster-form" disabled={bulkForm.processing || bulkForm.data.user_ids.length === 0}>
                            <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
                            Assign Roster
                        </Button>
                    </>
                }
            >
                <form id="bulk-roster-form" onSubmit={submitBulk} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label required>Employees</Label>
                        <MultiSelect
                            options={options.employees.map((e) => ({
                                value: String(e.id),
                                label: `${e.name} (${e.code})`,
                            }))}
                            value={bulkForm.data.user_ids}
                            onChange={(vals) => bulkForm.setData('user_ids', vals)}
                            placeholder="Select one or more employees..."
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label required>Shift to Assign</Label>
                        <Select value={bulkForm.data.shift_id} onValueChange={(v) => bulkForm.setData('shift_id', v)}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {shifts.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name} ({s.is_day_off ? 'Day Off' : `${s.office_start_time}–${s.office_end_time}`})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Assign Period</Label>
                        <Select
                            value={bulkForm.data.assign_by}
                            onValueChange={(v) => bulkForm.setData('assign_by', v as 'date_range' | 'month')}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="date_range">Custom Date Range</SelectItem>
                                <SelectItem value="month">Entire Viewed Month ({MONTH_NAMES[month - 1]} {year})</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {bulkForm.data.assign_by === 'date_range' && (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label required>Start Date</Label>
                                <DatePicker value={bulkForm.data.start_date} onStringChange={(d) => bulkForm.setData('start_date', d)} />
                            </div>
                            <div className="space-y-1.5">
                                <Label required>End Date</Label>
                                <DatePicker value={bulkForm.data.end_date} onStringChange={(d) => bulkForm.setData('end_date', d)} />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold">Skip Gazetted Holidays</div>
                            <div className="text-[11px] text-muted-foreground">Do not overwrite holiday dates in the selected range</div>
                        </div>
                        <Switch checked={bulkForm.data.skip_holidays} onCheckedChange={(v) => bulkForm.setData('skip_holidays', v)} />
                    </div>

                    <div className="space-y-1.5">
                        <Label>Remarks (Optional)</Label>
                        <Input
                            value={bulkForm.data.remarks}
                            onChange={(e) => bulkForm.setData('remarks', e.target.value)}
                            placeholder="Optional roster note"
                        />
                    </div>
                </form>
            </ActionDrawer>
        </div>
    );
}
