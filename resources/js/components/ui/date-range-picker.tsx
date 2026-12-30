import * as React from 'react';
import {
    endOfMonth,
    format,
    startOfMonth,
    subDays,
    subMonths,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DayPicker, type DateRange } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DateRangePickerProps {
    value: DateRange | undefined;
    onChange: (range: DateRange | undefined) => void;
    placeholder?: string;
    className?: string;
}

const PRESETS = [
    {
        label: 'Today',
        get: (): DateRange => {
            const d = new Date();
            return { from: d, to: d };
        },
    },
    {
        label: 'Last 7 Days',
        get: (): DateRange => ({ from: subDays(new Date(), 6), to: new Date() }),
    },
    {
        label: 'Last 30 Days',
        get: (): DateRange => ({ from: subDays(new Date(), 29), to: new Date() }),
    },
    {
        label: 'This Month',
        get: (): DateRange => ({
            from: startOfMonth(new Date()),
            to: endOfMonth(new Date()),
        }),
    },
    {
        label: 'Last Month',
        get: (): DateRange => {
            const prev = subMonths(new Date(), 1);
            return { from: startOfMonth(prev), to: endOfMonth(prev) };
        },
    },
];

export function DateRangePicker({
    value,
    onChange,
    placeholder = 'Select date range',
    className,
}: DateRangePickerProps) {
    const [open, setOpen] = React.useState(false);

    const label = React.useMemo(() => {
        if (!value?.from) return placeholder;
        if (!value.to) return format(value.from, 'dd MMM yyyy');
        return `${format(value.from, 'dd MMM yyyy')} – ${format(value.to, 'dd MMM yyyy')}`;
    }, [value, placeholder]);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    className={cn(
                        'flex h-8 w-full min-w-[210px] items-center justify-between gap-2 rounded-md border border-input bg-card px-2.5 text-xs shadow-xs hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer',
                        !value?.from && 'text-muted-foreground',
                        className,
                    )}
                >
                    <span className="flex items-center gap-2 truncate">
                        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate tabular-nums">{label}</span>
                    </span>
                    {value?.from && (
                        <span
                            role="button"
                            tabIndex={0}
                            aria-label="Clear range"
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange(undefined);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    onChange(undefined);
                                }
                            }}
                            className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                            <X className="h-3 w-3" />
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <div className="flex flex-col sm:flex-row">
                    {/* Quick Presets */}
                    <div className="flex sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border p-2 overflow-x-auto">
                        {PRESETS.map((preset) => (
                            <Button
                                key={preset.label}
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="justify-start whitespace-nowrap"
                                onClick={() => {
                                    onChange(preset.get());
                                    setOpen(false);
                                }}
                            >
                                {preset.label}
                            </Button>
                        ))}
                    </div>

                    <div className="p-3">
                        <DayPicker
                            mode="range"
                            numberOfMonths={2}
                            selected={value}
                            onSelect={onChange}
                            components={{
                                Chevron: ({ orientation }) =>
                                    orientation === 'left' ? (
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                    ) : (
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    ),
                            }}
                            classNames={{
                                root: 'relative',
                                months: 'flex flex-col sm:flex-row gap-4',
                                month: 'space-y-2',
                                month_caption: 'flex items-center justify-center h-7 text-xs font-semibold',
                                nav: 'pointer-events-none absolute inset-x-0 top-0 flex h-7 items-center justify-between',
                                button_previous: 'pointer-events-auto h-7 w-7 rounded-md border border-border bg-card hover:bg-accent flex items-center justify-center cursor-pointer',
                                button_next: 'pointer-events-auto h-7 w-7 rounded-md border border-border bg-card hover:bg-accent flex items-center justify-center cursor-pointer',
                                weekdays: 'flex',
                                weekday: 'w-8 h-6 flex items-center justify-center text-[10px] font-medium text-muted-foreground',
                                week: 'flex mt-0.5',
                                day: 'h-8 w-8 p-0 text-center text-xs',
                                day_button: 'h-8 w-8 rounded-md flex items-center justify-center hover:bg-accent cursor-pointer',
                                range_start: '[&>button]:bg-primary [&>button]:text-primary-foreground rounded-l-md',
                                range_end: '[&>button]:bg-primary [&>button]:text-primary-foreground rounded-r-md',
                                range_middle: '[&>button]:bg-primary/15 [&>button]:text-foreground [&>button]:rounded-none',
                                today: '[&>button]:font-semibold [&>button]:text-primary',
                                outside: 'text-muted-foreground/40',
                            }}
                        />
                        <div className="mt-2 flex justify-end gap-2 border-t border-border pt-2">
                            <Button variant="ghost" size="sm" onClick={() => onChange(undefined)}>
                                Clear
                            </Button>
                            <Button size="sm" onClick={() => setOpen(false)}>
                                Apply
                            </Button>
                        </div>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
