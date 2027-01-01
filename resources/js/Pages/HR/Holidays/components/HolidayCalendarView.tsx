import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { HolidayRow } from '../types';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export function HolidayCalendarView({
    holidays,
    initialYear,
    initialMonth,
    canAdd,
    onAddDate,
    onEditHoliday,
}: {
    holidays: HolidayRow[];
    initialYear: number;
    initialMonth: number;
    canAdd: boolean;
    onAddDate: (dateStr: string) => void;
    onEditHoliday: (holiday: HolidayRow) => void;
}) {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const [calYear, setCalYear] = useState(initialYear);
    const [calMonth, setCalMonth] = useState(initialMonth); // 1..12

    const holidaysByDate = useMemo(() => {
        const map = new Map<string, HolidayRow[]>();
        for (const h of holidays) {
            if (!h.date) continue;
            const list = map.get(h.date) ?? [];
            list.push(h);
            map.set(h.date, list);
        }
        return map;
    }, [holidays]);

    const cells = useMemo(() => {
        const firstDay = new Date(calYear, calMonth - 1, 1);
        const daysInMonth = new Date(calYear, calMonth, 0).getDate();
        // Monday-first offset (0=Mon .. 6=Sun)
        const jsDay = firstDay.getDay();
        const startOffset = jsDay === 0 ? 6 : jsDay - 1;

        const grid: Array<{ day: number | null; dateStr: string | null }> = [];
        for (let i = 0; i < startOffset; i++) {
            grid.push({ day: null, dateStr: null });
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            grid.push({ day: d, dateStr });
        }
        while (grid.length % 7 !== 0) {
            grid.push({ day: null, dateStr: null });
        }
        return grid;
    }, [calYear, calMonth]);

    const goPrev = () => {
        if (calMonth === 1) {
            setCalMonth(12);
            setCalYear((y) => y - 1);
        } else {
            setCalMonth((m) => m - 1);
        }
    };

    const goNext = () => {
        if (calMonth === 12) {
            setCalMonth(1);
            setCalYear((y) => y + 1);
        } else {
            setCalMonth((m) => m + 1);
        }
    };

    const goToday = () => {
        setCalYear(today.getFullYear());
        setCalMonth(today.getMonth() + 1);
    };

    return (
        <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" className="h-7 w-7 p-0" onClick={goPrev} aria-label="Previous month">
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <h3 className="min-w-36 text-center text-sm font-semibold">
                        {MONTH_NAMES[calMonth - 1]} {calYear}
                    </h3>
                    <Button type="button" variant="outline" size="sm" className="h-7 w-7 p-0" onClick={goNext} aria-label="Next month">
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={goToday}>
                        Today
                    </Button>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>Click any date to add a holiday</span>
                </div>
            </div>

            <div className="grid grid-cols-7 border-b border-border bg-muted/20 text-center text-[11px] font-medium text-muted-foreground">
                {WEEKDAY_HEADERS.map((w) => (
                    <div key={w} className="border-r border-border/60 py-2 last:border-r-0">
                        {w}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
                {cells.map((cell, idx) => {
                    if (!cell.day || !cell.dateStr) {
                        return <div key={`empty-${idx}`} className="min-h-24 bg-muted/10 p-1.5" />;
                    }
                    const dayHolidays = holidaysByDate.get(cell.dateStr) ?? [];
                    const isToday = cell.dateStr === todayStr;

                    return (
                        <div
                            key={cell.dateStr}
                            onClick={() => {
                                if (canAdd) {
                                    onAddDate(cell.dateStr!);
                                }
                            }}
                            className={`group min-h-24 p-1.5 transition-colors ${
                                canAdd ? 'cursor-pointer hover:bg-muted/30' : ''
                            } ${isToday ? 'bg-primary/5' : ''}`}
                        >
                            <div className="flex items-center justify-between">
                                <span
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium tabular-nums ${
                                        isToday
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-foreground/80'
                                    }`}
                                >
                                    {cell.day}
                                </span>
                                {canAdd && (
                                    <Plus className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                                )}
                            </div>

                            <div className="mt-1 space-y-1">
                                {dayHolidays.map((h) => (
                                    <button
                                        key={h.id}
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (h.can_edit) {
                                                onEditHoliday(h);
                                            }
                                        }}
                                        className={`flex w-full items-center justify-between gap-1 rounded px-1.5 py-0.5 text-left text-[10px] font-medium transition-colors ${
                                            h.holiday_type === 'Weekly Off'
                                                ? 'bg-muted text-muted-foreground hover:bg-muted/80'
                                                : 'bg-primary/15 text-primary hover:bg-primary/25'
                                        }`}
                                        title={`${h.occasion} (${h.holiday_type})`}
                                    >
                                        <span className="truncate">{h.occasion}</span>
                                        {h.holiday_type !== 'Weekly Off' && (
                                            <Badge variant="outline" className="h-3.5 shrink-0 border-primary/30 px-1 text-[9px]">
                                                {h.holiday_type}
                                            </Badge>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
