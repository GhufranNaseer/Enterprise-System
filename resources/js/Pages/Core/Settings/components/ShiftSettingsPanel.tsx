import { Link, router } from '@inertiajs/react';
import { CalendarClock, ExternalLink, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const DAY_LABELS: Record<number, string> = {
    0: 'Sun',
    1: 'Mon',
    2: 'Tue',
    3: 'Wed',
    4: 'Thu',
    5: 'Fri',
    6: 'Sat',
};

export interface ShiftSettingRow {
    id: number;
    name: string;
    short_code?: string | null;
    color?: string | null;
    office_start_time: string;
    halfday_mark_time?: string | null;
    office_end_time: string;
    late_mark_duration?: number | null;
    clockin_in_day?: number | null;
    office_open_days?: number[] | null;
}

export function ShiftSettingsPanel({
    shifts,
    defaultShiftId,
}: {
    shifts: ShiftSettingRow[];
    defaultShiftId: number | null;
}) {
    const handleSetDefault = (shiftId: number) => {
        router.post(
            '/settings/attendance/default-shift',
            { default_shift_id: shiftId },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Default shift updated.'),
                onError: () => toast.error('Failed to update default shift.'),
            },
        );
    };

    const handleDelete = (shiftId: number) => {
        if (shiftId === defaultShiftId) return;
        router.delete(`/shifts/${shiftId}`, {
            preserveScroll: true,
            onSuccess: () => toast.success('Shift deleted.'),
            onError: () => toast.error('Failed to delete shift.'),
        });
    };

    return (
        <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">Employee Shift Settings</h3>
                        <p className="text-xs text-muted-foreground">
                            View configured shifts, set the default company shift, or open Shift Management to add/edit shifts.
                        </p>
                    </div>
                </div>
                <Button size="sm" variant="outline" asChild>
                    <Link href="/shifts">
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        Manage Shifts
                    </Link>
                </Button>
            </div>

            <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/50 text-muted-foreground">
                        <tr>
                            <th className="px-4 py-2.5 font-semibold">Name</th>
                            <th className="px-4 py-2.5 font-semibold">Time</th>
                            <th className="px-4 py-2.5 font-semibold">Others</th>
                            <th className="px-4 py-2.5 font-semibold">Default</th>
                            <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {shifts.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                                    No shifts configured yet.
                                </td>
                            </tr>
                        ) : (
                            shifts.map((s) => {
                                const isDefault = s.id === defaultShiftId;
                                const openDays = Array.isArray(s.office_open_days)
                                    ? s.office_open_days.map((d) => DAY_LABELS[d] ?? d).join(', ')
                                    : '—';
                                return (
                                    <tr key={s.id} className="hover:bg-muted/20">
                                        <td className="px-4 py-2.5">
                                            <Badge
                                                style={{
                                                    backgroundColor: s.color || '#3b82f6',
                                                    color: '#ffffff',
                                                }}
                                            >
                                                {s.name}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-2.5 space-y-0.5 text-[11px]">
                                            <div>Start: <strong>{s.office_start_time?.slice(0, 5)}</strong></div>
                                            {s.halfday_mark_time && (
                                                <div>Half Day: <strong>{s.halfday_mark_time.slice(0, 5)}</strong></div>
                                            )}
                                            <div>End: <strong>{s.office_end_time?.slice(0, 5)}</strong></div>
                                        </td>
                                        <td className="px-4 py-2.5 space-y-0.5 text-[11px] text-muted-foreground">
                                            <div>Late Mark: {s.late_mark_duration ?? 0} min</div>
                                            <div>Clock-in / Day: {s.clockin_in_day ?? 1}</div>
                                            <div>Open Days: {openDays}</div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="default_shift_id"
                                                    checked={isDefault}
                                                    onChange={() => handleSetDefault(s.id)}
                                                    className="accent-primary"
                                                />
                                                <span>{isDefault ? 'Default' : 'Set Default'}</span>
                                            </label>
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            {!isDefault && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive"
                                                    onClick={() => handleDelete(s.id)}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}
