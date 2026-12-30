import * as React from 'react';
import { format, isValid, parseISO } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface DatePickerProps {
    value?: Date | string | null;
    onChange?: (date: Date | undefined) => void;
    onStringChange?: (ymd: string) => void;
    placeholder?: string;
    clearable?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    fromYear?: number;
    toYear?: number;
    disableFuture?: boolean;
    className?: string;
}

function toDate(value?: Date | string | null): Date | undefined {
    if (!value) return undefined;
    if (value instanceof Date) return isValid(value) ? value : undefined;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : undefined;
}

export function DatePicker({
    value,
    onChange,
    onStringChange,
    placeholder = 'Select date',
    clearable = false,
    disabled = false,
    invalid = false,
    fromYear = 1950,
    toYear = 2035,
    disableFuture = false,
    className,
}: DatePickerProps) {
    const [open, setOpen] = React.useState(false);
    const selectedDate = React.useMemo(() => toDate(value), [value]);

    const handleSelect = (date: Date | undefined) => {
        onChange?.(date);
        onStringChange?.(date ? format(date, 'yyyy-MM-dd') : '');
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    disabled={disabled}
                    aria-invalid={invalid}
                    className={cn(
                        'flex h-8 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-2.5 text-xs shadow-xs transition-colors hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive cursor-pointer',
                        !selectedDate && 'text-muted-foreground',
                        className,
                    )}
                >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                        <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">
                            {selectedDate ? format(selectedDate, 'dd MMM yyyy') : placeholder}
                        </span>
                    </span>
                    {clearable && selectedDate && (
                        <span
                            role="button"
                            tabIndex={0}
                            aria-label="Clear date"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleSelect(undefined);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    handleSelect(undefined);
                                }
                            }}
                            className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                            <X className="h-3 w-3" />
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3" align="start">
                <DayPicker
                    mode="single"
                    captionLayout="dropdown"
                    startMonth={new Date(fromYear, 0)}
                    endMonth={new Date(toYear, 11)}
                    defaultMonth={selectedDate ?? new Date()}
                    selected={selectedDate}
                    disabled={disableFuture ? { after: new Date() } : undefined}
                    onSelect={handleSelect}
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
                        months: 'flex flex-col',
                        month: 'space-y-3',
                        month_caption: 'flex items-center justify-center h-8 px-9',
                        dropdowns: 'flex items-center gap-1.5',
                        dropdown:
                            'h-7 rounded-md border border-input bg-card px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer',
                        caption_label: 'hidden',
                        nav: 'pointer-events-none absolute inset-x-0 top-0 flex h-8 items-center justify-between',
                        button_previous:
                            'pointer-events-auto h-7 w-7 rounded-md border border-border bg-card text-foreground hover:bg-accent inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none',
                        button_next:
                            'pointer-events-auto h-7 w-7 rounded-md border border-border bg-card text-foreground hover:bg-accent inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none',
                        month_grid: 'w-full border-collapse',
                        weekdays: 'flex',
                        weekday:
                            'w-8 h-7 flex items-center justify-center text-[10px] font-medium text-muted-foreground',
                        week: 'flex mt-0.5',
                        day: 'h-8 w-8 p-0 text-center text-xs rounded-md',
                        day_button:
                            'h-8 w-8 rounded-md flex items-center justify-center hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer',
                        selected:
                            '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary/90 font-semibold',
                        today: '[&>button]:border [&>button]:border-primary/50 [&>button]:font-semibold',
                        outside: 'text-muted-foreground/40',
                        disabled: 'opacity-40 pointer-events-none',
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}
