import { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { AlertTriangle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ShiftRow {
    id: number;
    name: string;
    short_code: string;
    color: string;
    office_start_time: string;
    office_end_time: string;
    halfday_mark_time: string;
    late_mark_duration: number;
    clockin_in_day: number;
    office_open_days: string[];
}

interface Props {
    shifts: ShiftRow[];
    attendanceSetting: {
        office_start_time: string;
        office_end_time: string;
        late_mark_duration: number;
        late_mark_count_deduction: number;
        half_day_count_deduction: number;
        default_shift_id: number | null;
    } | null;
    can?: {
        manage: boolean;
    };
}

export default function ShiftsIndex({ shifts, attendanceSetting, can }: Props) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        name: '',
        short_code: '',
        office_start_time: '09:00',
        office_end_time: '18:00',
        halfday_mark_time: '13:00',
        late_mark_duration: '15',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/shifts', {
            onSuccess: () => {
                setOpen(false);
                form.reset();
                toast.success('Shift created.');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Shifts" />

            <PageHeader
                title="Shifts"
                description="Configure employee work shifts, grace periods, and half-day thresholds."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Shifts' },
                ]}
                actions={
                    (!can || can.manage) ? (
                        <Button onClick={() => setOpen(true)}>
                            <Plus /> New Shift
                        </Button>
                    ) : undefined
                }
            />

            <div className="space-y-4">
                {attendanceSetting && (
                    <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>
                            <strong>Legacy settings baseline:</strong> <code>{attendanceSetting.office_start_time}</code>–
                            <code>{attendanceSetting.office_end_time}</code>, grace{' '}
                            <code>{attendanceSetting.late_mark_duration}m</code>, late deduction{' '}
                            <code>{attendanceSetting.late_mark_count_deduction}</code>, half-day deduction{' '}
                            <code>{attendanceSetting.half_day_count_deduction}</code>. Confirm discrepancy with General Shift before enabling auto-deductions.
                        </span>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {shifts.map((s) => (
                        <Card key={s.id} className="p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                                    <h3 className="text-sm font-semibold">{s.name}</h3>
                                </div>
                                <Badge variant="outline">{s.short_code}</Badge>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Window</span>
                                    <span className="font-mono font-medium">{s.office_start_time} – {s.office_end_time}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Late Grace</span>
                                    <span className="font-medium">{s.late_mark_duration} min</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Half-day Mark</span>
                                    <span className="font-mono">{s.halfday_mark_time}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Max Clock-ins</span>
                                    <span>{s.clockin_in_day}/day</span>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>

            <ActionDrawer
                open={open}
                onOpenChange={setOpen}
                title="Create Shift"
                description="Define a new work shift schedule."
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button type="submit" form="shift-form" disabled={form.processing}>Save Shift</Button>
                    </>
                }
            >
                <form id="shift-form" onSubmit={submit} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Shift Name</Label>
                        <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Short Code</Label>
                        <Input value={form.data.short_code} onChange={(e) => form.setData('short_code', e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Start Time</Label>
                            <Input type="time" value={form.data.office_start_time} onChange={(e) => form.setData('office_start_time', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>End Time</Label>
                            <Input type="time" value={form.data.office_end_time} onChange={(e) => form.setData('office_end_time', e.target.value)} />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Half-day Mark</Label>
                            <Input type="time" value={form.data.halfday_mark_time} onChange={(e) => form.setData('halfday_mark_time', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Grace Minutes</Label>
                            <Input type="number" value={form.data.late_mark_duration} onChange={(e) => form.setData('late_mark_duration', e.target.value)} />
                        </div>
                    </div>
                </form>
            </ActionDrawer>
        </AppLayout>
    );
}
