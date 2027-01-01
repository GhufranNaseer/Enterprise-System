import { Head, router } from '@inertiajs/react';
import { Calendar, CalendarDays, CalendarPlus, LayoutGrid, List, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { PageHeader } from '@/components/erp/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AppLayout } from '@/Layouts/AppLayout';
import { HolidayCalendarView } from './components/HolidayCalendarView';
import { HolidayFormDrawers } from './components/HolidayFormDrawers';
import type { HolidayRow, HolidaysPageProps } from './types';

const MONTHS = [
    { value: 'all', label: 'All Months' },
    { value: '1', label: 'January' },
    { value: '2', label: 'February' },
    { value: '3', label: 'March' },
    { value: '4', label: 'April' },
    { value: '5', label: 'May' },
    { value: '6', label: 'June' },
    { value: '7', label: 'July' },
    { value: '8', label: 'August' },
    { value: '9', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
];

export default function HolidaysIndex({ holidays, availableYears, filters, can }: HolidaysPageProps) {
    const [viewMode, setViewMode] = useState<'list' | 'grouped' | 'calendar'>('list');
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [prefillDate, setPrefillDate] = useState<string>('');
    const [defaultsOpen, setDefaultsOpen] = useState(false);
    const [editing, setEditing] = useState<HolidayRow | null>(null);
    const [deleting, setDeleting] = useState<HolidayRow | null>(null);

    const applyFilter = (overrides: Record<string, string>) => {
        router.get(
            '/holidays',
            { year: filters.year, month: filters.month, search, ...overrides },
            { preserveState: true, replace: true, only: ['holidays', 'filters'] },
        );
    };

    const groupedByMonth = useMemo(() => {
        const map = new Map<string, HolidayRow[]>();
        for (const h of holidays) {
            const list = map.get(h.month_label) ?? [];
            list.push(h);
            map.set(h.month_label, list);
        }
        return Array.from(map.entries());
    }, [holidays]);

    const numericYear = filters.year !== 'all' ? Number(filters.year) : new Date().getFullYear();

    return (
        <AppLayout>
            <Head title="Holidays" />

            <PageHeader
                title="Holidays"
                description={`Company holiday calendar (${holidays.length} holidays shown). Leave requests and Attendance summaries automatically honor holidays.`}
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Holidays' },
                ]}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {can.add && (
                            <Button variant="outline" size="sm" onClick={() => setDefaultsOpen(true)}>
                                <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                                Mark Default Holidays
                            </Button>
                        )}
                        {can.add && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setEditing(null);
                                    setDrawerOpen(true);
                                }}
                            >
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Holiday
                            </Button>
                        )}
                    </div>
                }
            />

            <div className="space-y-4">
                {/* Filter & View Bar */}
                <Card className="p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <Select value={filters.year} onValueChange={(v) => applyFilter({ year: v })}>
                                <SelectTrigger className="h-8 w-32 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Years</SelectItem>
                                    {availableYears.map((y) => (
                                        <SelectItem key={y} value={String(y)}>
                                            {y}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select value={filters.month} onValueChange={(v) => applyFilter({ month: v })}>
                                <SelectTrigger className="h-8 w-36 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {MONTHS.map((m) => (
                                        <SelectItem key={m.value} value={m.value}>
                                            {m.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <form
                                className="relative w-56"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilter({ search });
                                }}
                            >
                                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search occasion..."
                                    className="h-8 pl-8 text-xs"
                                />
                            </form>
                        </div>

                        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => setViewMode('list')}
                            >
                                <List className="mr-1 h-3.5 w-3.5" /> List
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'grouped' ? 'secondary' : 'ghost'}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => setViewMode('grouped')}
                            >
                                <LayoutGrid className="mr-1 h-3.5 w-3.5" /> By Month
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={viewMode === 'calendar' ? 'secondary' : 'ghost'}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => setViewMode('calendar')}
                            >
                                <Calendar className="mr-1 h-3.5 w-3.5" /> Calendar
                            </Button>
                        </div>
                    </div>
                </Card>

                {viewMode === 'calendar' ? (
                    <HolidayCalendarView
                        holidays={holidays}
                        initialYear={numericYear}
                        initialMonth={filters.month !== 'all' ? Number(filters.month) : new Date().getMonth() + 1}
                        canAdd={can.add}
                        onAddDate={(dateStr) => {
                            setEditing(null);
                            setPrefillDate(dateStr);
                            setDrawerOpen(true);
                        }}
                        onEditHoliday={(h) => {
                            setPrefillDate('');
                            setEditing(h);
                            setDrawerOpen(true);
                        }}
                    />
                ) : viewMode === 'list' ? (
                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto" role="region" aria-label="Company Holidays" tabIndex={0}>
                            <table className="w-full text-xs">
                                <caption className="sr-only">Company holidays table</caption>
                                <thead>
                                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                        <th scope="col" className="px-4 py-2.5">Date</th>
                                        <th scope="col" className="px-4 py-2.5">Day</th>
                                        <th scope="col" className="px-4 py-2.5">Occasion</th>
                                        <th scope="col" className="px-4 py-2.5">Category</th>
                                        <th scope="col" className="px-4 py-2.5 text-right w-24">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {holidays.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                                No holidays found for the selected filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        holidays.map((h) => (
                                            <tr key={h.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums">{h.date_label}</td>
                                                <td className="px-4 py-2.5 text-muted-foreground">{h.day}</td>
                                                <td className="px-4 py-2.5 font-medium text-foreground">
                                                    <span>{h.occasion}</span>
                                                    {h.is_upcoming && (
                                                        <Badge variant="success" className="ml-2 text-[10px] py-0">
                                                            Upcoming
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <Badge variant="outline">{h.holiday_type}</Badge>
                                                </td>
                                                <td className="px-4 py-2.5 text-right space-x-1">
                                                    {h.can_edit && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            onClick={() => {
                                                                setEditing(h);
                                                                setDrawerOpen(true);
                                                            }}
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    {h.can_delete && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() => setDeleting(h)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {groupedByMonth.map(([monthTitle, items]) => (
                            <Card key={monthTitle} className="divide-y divide-border overflow-hidden">
                                <div className="flex items-center justify-between bg-muted/40 px-4 py-2.5 text-xs font-semibold">
                                    <span className="inline-flex items-center gap-1.5">
                                        <CalendarDays className="h-3.5 w-3.5 text-primary" />
                                        {monthTitle}
                                    </span>
                                    <Badge variant="secondary">{items.length}</Badge>
                                </div>
                                {items.map((h) => (
                                    <div key={h.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                                        <div>
                                            <div className="font-medium text-foreground">{h.occasion}</div>
                                            <div className="text-[11px] text-muted-foreground tabular-nums">
                                                {h.date_label} · {h.day}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            {h.can_edit && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() => {
                                                        setEditing(h);
                                                        setDrawerOpen(true);
                                                    }}
                                                >
                                                    <Pencil className="h-3 w-3" />
                                                </Button>
                                            )}
                                            {h.can_delete && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-destructive hover:text-destructive"
                                                    onClick={() => setDeleting(h)}
                                                >
                                                    <Trash2 className="h-3 w-3" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <HolidayFormDrawers
                open={drawerOpen}
                onOpenChange={(open) => {
                    setDrawerOpen(open);
                    if (!open) setPrefillDate('');
                }}
                editing={editing}
                prefillDate={prefillDate}
                defaultsOpen={defaultsOpen}
                onDefaultsOpenChange={setDefaultsOpen}
                currentYear={numericYear}
            />

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Remove "${deleting?.occasion ?? ''}"?`}
                description="This holiday date will revert to a regular working or weekend day in Attendance."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/holidays/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.info('Holiday removed.');
                            setDeleting(null);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
