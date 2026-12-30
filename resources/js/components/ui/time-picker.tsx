import * as React from 'react';
import { Clock } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TimePickerProps {
    value: string; // "HH:mm" (24h format)
    onChange: (hhmm: string) => void;
    placeholder?: string;
    disabled?: boolean;
    className?: string;
}

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function parse24(hhmm: string): { hour: string; minute: string; period: 'AM' | 'PM' } {
    const [hRaw, mRaw] = (hhmm || '09:00').split(':');
    const h = Math.min(23, Math.max(0, Number(hRaw) || 0));
    const m = Math.min(59, Math.max(0, Number(mRaw) || 0));
    const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return {
        hour: String(hour12).padStart(2, '0'),
        minute: String(m).padStart(2, '0'),
        period,
    };
}

function to24(hour12: string, minute: string, period: 'AM' | 'PM'): string {
    let h = Number(hour12) % 12;
    if (period === 'PM') h += 12;
    return `${String(h).padStart(2, '0')}:${minute}`;
}

export function TimePicker({
    value,
    onChange,
    placeholder = 'Select time',
    disabled = false,
    className,
}: TimePickerProps) {
    const [open, setOpen] = React.useState(false);
    const parsed = React.useMemo(() => parse24(value), [value]);

    const displayLabel = value
        ? `${parsed.hour}:${parsed.minute} ${parsed.period}`
        : placeholder;

    return (
        <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    disabled={disabled}
                    className={cn(
                        'flex h-8 w-full items-center gap-2 rounded-md border border-input bg-card px-2.5 text-xs shadow-xs hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring/40 disabled:opacity-50 cursor-pointer',
                        !value && 'text-muted-foreground',
                        className,
                    )}
                >
                    <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="tabular-nums">{displayLabel}</span>
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-2" align="start">
                <div className="grid grid-cols-3 gap-1.5">
                    <div className="max-h-44 overflow-y-auto space-y-0.5 pr-0.5">
                        <div className="text-[10px] font-semibold text-muted-foreground text-center pb-1">Hr</div>
                        {HOURS.map((h) => (
                            <button
                                key={h}
                                type="button"
                                onClick={() => onChange(to24(h, parsed.minute, parsed.period))}
                                className={cn(
                                    'w-full rounded-sm py-1 text-xs tabular-nums cursor-pointer',
                                    parsed.hour === h
                                        ? 'bg-primary text-primary-foreground font-semibold'
                                        : 'hover:bg-accent',
                                )}
                            >
                                {h}
                            </button>
                        ))}
                    </div>

                    <div className="max-h-44 overflow-y-auto space-y-0.5 pr-0.5">
                        <div className="text-[10px] font-semibold text-muted-foreground text-center pb-1">Min</div>
                        {MINUTES.map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => onChange(to24(parsed.hour, m, parsed.period))}
                                className={cn(
                                    'w-full rounded-sm py-1 text-xs tabular-nums cursor-pointer',
                                    parsed.minute === m
                                        ? 'bg-primary text-primary-foreground font-semibold'
                                        : 'hover:bg-accent',
                                )}
                            >
                                {m}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-1">
                        <div className="text-[10px] font-semibold text-muted-foreground text-center pb-1">AM/PM</div>
                        {(['AM', 'PM'] as const).map((p) => (
                            <button
                                key={p}
                                type="button"
                                onClick={() => onChange(to24(parsed.hour, parsed.minute, p))}
                                className={cn(
                                    'w-full rounded-sm py-1.5 text-xs font-medium cursor-pointer',
                                    parsed.period === p
                                        ? 'bg-primary text-primary-foreground'
                                        : 'border border-border hover:bg-accent',
                                )}
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="mt-2 pt-2 border-t border-border flex justify-end">
                    <Button size="sm" onClick={() => setOpen(false)}>Done</Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
