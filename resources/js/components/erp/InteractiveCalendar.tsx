import { useMemo, useState } from 'react';
import {
    addMonths,
    eachDayOfInterval,
    endOfMonth,
    endOfWeek,
    format,
    isSameDay,
    isSameMonth,
    startOfMonth,
    startOfWeek,
    subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface CalendarEvent {
    id: string;
    title: string;
    date: string; // YYYY-MM-DD
    color?: string;
    meta?: string;
}

interface InteractiveCalendarProps {
    events: CalendarEvent[];
    onEventClick?: (event: CalendarEvent) => void;
    onDayClick?: (date: string) => void;
    className?: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function InteractiveCalendar({
    events,
    onEventClick,
    onDayClick,
    className,
}: InteractiveCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState(() => new Date());

    const days = useMemo(() => {
        const start = startOfWeek(startOfMonth(currentMonth));
        const end = endOfWeek(endOfMonth(currentMonth));
        return eachDayOfInterval({ start, end });
    }, [currentMonth]);

    const today = new Date();

    return (
        <Card className={cn('overflow-hidden', className)}>
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h3 className="text-sm font-semibold">{format(currentMonth, 'MMMM yyyy')}</h3>
                <div className="flex items-center gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentMonth(new Date())}
                    >
                        Today
                    </Button>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Previous month"
                        onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Next month"
                        onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-7 border-b border-border bg-muted/40">
                {WEEKDAYS.map((day) => (
                    <div
                        key={day}
                        className="px-2 py-2 text-center text-[11px] font-medium text-muted-foreground"
                    >
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-border">
                {days.map((day) => {
                    const ymd = format(day, 'yyyy-MM-dd');
                    const dayEvents = events.filter((e) => e.date === ymd);
                    const inMonth = isSameMonth(day, currentMonth);
                    const isToday = isSameDay(day, today);

                    return (
                        <div
                            key={ymd}
                            onClick={() => onDayClick?.(ymd)}
                            className={cn(
                                'min-h-[82px] sm:min-h-[96px] p-1.5 transition-colors',
                                !inMonth && 'bg-muted/25 text-muted-foreground/50',
                                onDayClick && 'cursor-pointer hover:bg-muted/30',
                            )}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span
                                    className={cn(
                                        'inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium tabular-nums',
                                        isToday && 'bg-primary text-primary-foreground',
                                    )}
                                >
                                    {format(day, 'd')}
                                </span>
                            </div>

                            <div className="space-y-1">
                                {dayEvents.slice(0, 2).map((ev) => (
                                    <button
                                        key={ev.id}
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onEventClick?.(ev);
                                        }}
                                        className="flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-left text-[10px] font-medium truncate hover:opacity-85 cursor-pointer"
                                        style={{
                                            backgroundColor: `${ev.color ?? '#2563eb'}1a`,
                                            color: ev.color ?? '#2563eb',
                                        }}
                                    >
                                        <span
                                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: ev.color ?? '#2563eb' }}
                                        />
                                        <span className="truncate">{ev.title}</span>
                                    </button>
                                ))}
                                {dayEvents.length > 2 && (
                                    <span className="block px-1 text-[10px] text-muted-foreground">
                                        +{dayEvents.length - 2} more
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
