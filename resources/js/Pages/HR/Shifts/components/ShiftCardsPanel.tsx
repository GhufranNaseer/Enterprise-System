import { router, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock, Pencil, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { ShiftRow } from '../types';

const DAYS = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
    { value: 0, label: 'Sun' },
];

export function ShiftCardsPanel({
    shifts,
    canManage,
    drawerOpen,
    onDrawerOpenChange,
    editingShift,
    onEditShift,
}: {
    shifts: ShiftRow[];
    canManage: boolean;
    drawerOpen: boolean;
    onDrawerOpenChange: (open: boolean) => void;
    editingShift: ShiftRow | null;
    onEditShift: (shift: ShiftRow) => void;
}) {
    const [deleting, setDeleting] = useState<ShiftRow | null>(null);

    const form = useForm({
        name: '',
        short_code: '',
        color: '#2563eb',
        office_start_time: '09:00',
        office_end_time: '17:30',
        halfday_mark_time: '12:00',
        late_mark_duration: 30,
        clockin_in_day: 1,
        early_clock_in: '' as string | number,
        office_open_days: [1, 2, 3, 4, 5, 6] as number[],
        set_as_default: false,
    });

    useEffect(() => {
        if (!drawerOpen) return;
        if (editingShift) {
            form.setData({
                name: editingShift.name,
                short_code: editingShift.short_code ?? '',
                color: editingShift.color || '#2563eb',
                office_start_time: editingShift.office_start_time || '09:00',
                office_end_time: editingShift.office_end_time || '17:30',
                halfday_mark_time: editingShift.halfday_mark_time || '',
                late_mark_duration: editingShift.late_mark_duration ?? 20,
                clockin_in_day: editingShift.clockin_in_day ?? 1,
                early_clock_in: editingShift.early_clock_in ?? '',
                office_open_days: editingShift.office_open_days?.length ? editingShift.office_open_days : [1, 2, 3, 4, 5, 6],
                set_as_default: editingShift.is_default,
            });
        } else {
            form.setData({
                name: '',
                short_code: '',
                color: '#2563eb',
                office_start_time: '09:00',
                office_end_time: '17:30',
                halfday_mark_time: '12:00',
                late_mark_duration: 30,
                clockin_in_day: 1,
                early_clock_in: '',
                office_open_days: [1, 2, 3, 4, 5, 6],
                set_as_default: false,
            });
        }
        form.clearErrors();
    }, [drawerOpen, editingShift]);

    const toggleDay = (d: number) => {
        const has = form.data.office_open_days.includes(d);
        form.setData(
            'office_open_days',
            has ? form.data.office_open_days.filter((x) => x !== d) : [...form.data.office_open_days, d],
        );
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            early_clock_in: d.early_clock_in === '' ? null : Number(d.early_clock_in),
        }));

        if (editingShift) {
            form.put(`/shifts/${editingShift.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    onDrawerOpenChange(false);
                    toast.success('Shift updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update shift.'),
            });
        } else {
            form.post('/shifts', {
                preserveScroll: true,
                onSuccess: () => {
                    onDrawerOpenChange(false);
                    toast.success('Shift created.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create shift.'),
            });
        }
    };

    return (
        <>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {shifts.map((s) => (
                    <Card key={s.id} className="flex flex-col justify-between p-4 space-y-3.5">
                        <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-border" style={{ backgroundColor: s.color }} />
                                    <div>
                                        <h3 className="text-sm font-semibold text-foreground">{s.name}</h3>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                            <Badge variant="outline" className="font-mono text-[10px]">{s.short_code || 'SH'}</Badge>
                                            {s.is_default && (
                                                <Badge variant="success" className="text-[10px]">
                                                    <CheckCircle2 className="mr-1 h-2.5 w-2.5" /> Default Shift
                                                </Badge>
                                            )}
                                            {s.is_day_off && <Badge variant="secondary" className="text-[10px]">Rest / Off</Badge>}
                                        </div>
                                    </div>
                                </div>

                                {canManage && (
                                    <div className="flex items-center gap-1">
                                        {!s.is_default && !s.is_day_off && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                title="Set as Default Shift"
                                                onClick={() =>
                                                    router.post(`/shifts/${s.id}/default`, {}, {
                                                        preserveScroll: true,
                                                        onSuccess: () => toast.success(`"${s.name}" set as default shift.`),
                                                    })
                                                }
                                            >
                                                <Star className="h-3.5 w-3.5 text-amber-500" />
                                            </Button>
                                        )}
                                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => onEditShift(s)}>
                                            <Pencil className="h-3.5 w-3.5" />
                                        </Button>
                                        {!s.is_default && !s.is_day_off && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() => setDeleting(s)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {!s.is_day_off && (
                                <div className="grid grid-cols-2 gap-2.5 rounded-md border border-border bg-muted/30 p-2.5 text-xs">
                                    <div>
                                        <span className="block text-[11px] text-muted-foreground">Shift Window</span>
                                        <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums">
                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                            {s.office_start_time} – {s.office_end_time}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-muted-foreground">Late Grace</span>
                                        <span className="font-medium tabular-nums">{s.late_mark_duration} min</span>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-muted-foreground">Half-Day Threshold</span>
                                        <span className="font-mono tabular-nums">{s.halfday_mark_time || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-muted-foreground">Max Punches / Early In</span>
                                        <span className="tabular-nums">
                                            {s.clockin_in_day}/day {s.early_clock_in ? `· ${s.early_clock_in}m early` : ''}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {!s.is_day_off && (
                                <div className="flex flex-wrap gap-1">
                                    {DAYS.map((d) => {
                                        const open = s.office_open_days.includes(d.value);
                                        return (
                                            <span
                                                key={d.value}
                                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                                    open ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground line-through'
                                                }`}
                                            >
                                                {d.label}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </Card>
                ))}
            </div>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={onDrawerOpenChange}
                title={editingShift ? `Edit Shift — ${editingShift.name}` : 'Create Shift'}
                description="Configure shift timings, grace minutes, half-day mark, and open weekdays."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onDrawerOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="shift-form" disabled={form.processing}>
                            {editingShift ? 'Update Shift' : 'Create Shift'}
                        </Button>
                    </>
                }
            >
                <form id="shift-form" onSubmit={submit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label required>Shift Name</Label>
                            <Input required value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="e.g. General Shift" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Short Code</Label>
                            <Input maxLength={8} value={form.data.short_code} onChange={(e) => form.setData('short_code', e.target.value)} placeholder="GS" />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Badge Color</Label>
                        <div className="flex items-center gap-2">
                            <Input value={form.data.color} onChange={(e) => form.setData('color', e.target.value)} className="font-mono" />
                            <input
                                type="color"
                                aria-label="Shift color"
                                value={/^#[0-9a-fA-F]{6}$/.test(form.data.color) ? form.data.color : '#2563eb'}
                                onChange={(e) => form.setData('color', e.target.value)}
                                className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Start Time</Label>
                            <Input type="time" required value={form.data.office_start_time} onChange={(e) => form.setData('office_start_time', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>End Time</Label>
                            <Input type="time" required value={form.data.office_end_time} onChange={(e) => form.setData('office_end_time', e.target.value)} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Half-Day Mark Time</Label>
                            <Input type="time" value={form.data.halfday_mark_time} onChange={(e) => form.setData('halfday_mark_time', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Late Grace (Minutes)</Label>
                            <Input
                                type="number"
                                min={0}
                                max={240}
                                required
                                value={form.data.late_mark_duration}
                                onChange={(e) => form.setData('late_mark_duration', Number(e.target.value))}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Max Clock-ins / Day</Label>
                            <Input
                                type="number"
                                min={1}
                                max={10}
                                value={form.data.clockin_in_day}
                                onChange={(e) => form.setData('clockin_in_day', Number(e.target.value))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Early Clock-in Allowed (Min)</Label>
                            <Input
                                type="number"
                                min={0}
                                max={360}
                                placeholder="Optional"
                                value={form.data.early_clock_in}
                                onChange={(e) => form.setData('early_clock_in', e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Shift Open Days</Label>
                        <div className="flex flex-wrap gap-1.5">
                            {DAYS.map((d) => {
                                const active = form.data.office_open_days.includes(d.value);
                                return (
                                    <button
                                        key={d.value}
                                        type="button"
                                        onClick={() => toggleDay(d.value)}
                                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                            active
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border bg-background text-muted-foreground'
                                        }`}
                                    >
                                        {d.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {(!editingShift || !editingShift.is_day_off) && (
                        <div className="flex items-center justify-between rounded-lg border border-border p-3">
                            <div>
                                <div className="text-xs font-semibold">Set as Company Default Shift</div>
                                <div className="text-[11px] text-muted-foreground">Applies to employees without an explicit daily roster override</div>
                            </div>
                            <Switch checked={form.data.set_as_default} onCheckedChange={(v) => form.setData('set_as_default', v)} />
                        </div>
                    )}
                </form>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete shift "${deleting?.name ?? ''}"?`}
                description="Shifts linked to attendance records or active schedules cannot be deleted."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/shifts/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success('Shift deleted.');
                            setDeleting(null);
                        },
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete shift.'),
                    });
                }}
            />
        </>
    );
}
