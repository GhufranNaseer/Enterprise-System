import { useForm } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { HolidayRow } from '../types';

const WEEKDAYS = [
    { value: 0, label: 'Sunday' },
    { value: 6, label: 'Saturday' },
    { value: 5, label: 'Friday' },
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
];

export function HolidayFormDrawers({
    open,
    onOpenChange,
    editing,
    prefillDate,
    defaultsOpen,
    onDefaultsOpenChange,
    currentYear,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editing: HolidayRow | null;
    prefillDate?: string;
    defaultsOpen: boolean;
    onDefaultsOpenChange: (open: boolean) => void;
    currentYear: number;
}) {
    const form = useForm({
        date: '',
        occasion: '',
        holiday_type: 'Gazetted',
    });

    const defaultsForm = useForm({
        year: currentYear,
        weekdays: [0] as number[],
        occasion: '',
    });

    useEffect(() => {
        if (!open) return;
        if (editing) {
            form.setData({
                date: editing.date,
                occasion: editing.occasion,
                holiday_type: editing.holiday_type || 'Gazetted',
            });
        } else {
            form.setData({
                date: prefillDate || '',
                occasion: '',
                holiday_type: 'Gazetted',
            });
        }
        form.clearErrors();
    }, [open, editing, prefillDate]);

    const submitHoliday = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/holidays/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    toast.success('Holiday updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update holiday.'),
            });
        } else {
            form.post('/holidays', {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    toast.success('Holiday added.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to add holiday.'),
            });
        }
    };

    const toggleWeekday = (d: number) => {
        const has = defaultsForm.data.weekdays.includes(d);
        defaultsForm.setData(
            'weekdays',
            has ? defaultsForm.data.weekdays.filter((x) => x !== d) : [...defaultsForm.data.weekdays, d],
        );
    };

    const submitDefaults = (e: React.FormEvent) => {
        e.preventDefault();
        defaultsForm.post('/holidays/mark-defaults', {
            preserveScroll: true,
            onSuccess: () => {
                onDefaultsOpenChange(false);
                toast.success('Default weekly holidays marked.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to mark default holidays.'),
        });
    };

    return (
        <>
            <ActionDrawer
                open={open}
                onOpenChange={onOpenChange}
                size="sm"
                title={editing ? 'Edit Holiday' : 'Add Holiday'}
                description="Leave applications and attendance summaries automatically honor company holidays."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="holiday-form" disabled={form.processing}>
                            {editing ? 'Update Holiday' : 'Save Holiday'}
                        </Button>
                    </>
                }
            >
                <form id="holiday-form" onSubmit={submitHoliday} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Date</Label>
                        <DatePicker
                            value={form.data.date}
                            invalid={Boolean(form.errors.date)}
                            onStringChange={(ymd) => form.setData('date', ymd)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Occasion</Label>
                        <Input
                            required
                            value={form.data.occasion}
                            onChange={(e) => form.setData('occasion', e.target.value)}
                            placeholder="e.g. Eid-ul-Fitr / Pakistan Day"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Category / Type</Label>
                        <Select value={form.data.holiday_type} onValueChange={(v) => form.setData('holiday_type', v)}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Gazetted">Gazetted</SelectItem>
                                <SelectItem value="National">National</SelectItem>
                                <SelectItem value="Religious">Religious</SelectItem>
                                <SelectItem value="Company">Company Special</SelectItem>
                                <SelectItem value="Weekly Off">Weekly Off</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </form>
            </ActionDrawer>

            <ActionDrawer
                open={defaultsOpen}
                onOpenChange={onDefaultsOpenChange}
                size="sm"
                title="Mark Default Weekly Holidays"
                description="Bulk-generate recurring weekly holidays (e.g. all Sundays) for an entire year. Existing holiday dates are skipped safely."
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => onDefaultsOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="default-holidays-form"
                            disabled={defaultsForm.processing || defaultsForm.data.weekdays.length === 0}
                        >
                            Generate Holidays
                        </Button>
                    </>
                }
            >
                <form id="default-holidays-form" onSubmit={submitDefaults} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label required>Target Year</Label>
                        <Input
                            type="number"
                            min={2020}
                            max={2100}
                            value={defaultsForm.data.year}
                            onChange={(e) => defaultsForm.setData('year', Number(e.target.value))}
                            className="tabular-nums"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label required>Select Weekly Rest Days</Label>
                        <div className="flex flex-wrap gap-2">
                            {WEEKDAYS.map((w) => {
                                const active = defaultsForm.data.weekdays.includes(w.value);
                                return (
                                    <button
                                        key={w.value}
                                        type="button"
                                        onClick={() => toggleWeekday(w.value)}
                                        className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                                            active
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border bg-background text-muted-foreground'
                                        }`}
                                    >
                                        {w.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Custom Occasion Label (Optional)</Label>
                        <Input
                            value={defaultsForm.data.occasion}
                            onChange={(e) => defaultsForm.setData('occasion', e.target.value)}
                            placeholder="Defaults to e.g. Sunday Weekly Off"
                        />
                    </div>
                </form>
            </ActionDrawer>
        </>
    );
}
