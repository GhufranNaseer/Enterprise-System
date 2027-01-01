import { Head, router } from '@inertiajs/react';
import { Calendar, Clock, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/erp/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/Layouts/AppLayout';
import { AttendanceReportPanel } from './components/AttendanceReportPanel';
import { LeaveReportPanel } from './components/LeaveReportPanel';
import type { HrReportsPageProps } from './types';

export default function HrReportsIndex({
    tab,
    attendanceReport,
    leaveReport,
    filters,
    options,
    can,
}: HrReportsPageProps) {
    const [activeTab, setActiveTab] = useState<'attendance' | 'leaves'>(tab);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const [search, setSearch] = useState(filters.search);

    const applyFilters = (overrides: Record<string, string | number | null> = {}) => {
        router.get(
            '/reports',
            {
                tab: activeTab,
                start_date: startDate,
                end_date: endDate,
                employee_id: filters.employee_id,
                department_id: filters.department_id,
                designation_id: filters.designation_id,
                search,
                ...overrides,
            },
            { preserveState: true, replace: true, only: ['tab', 'attendanceReport', 'leaveReport', 'filters'] },
        );
    };

    const switchTab = (next: string) => {
        const valid = next as 'attendance' | 'leaves';
        setActiveTab(valid);
        applyFilters({ tab: valid });
    };

    const queryParams = new URLSearchParams({
        start_date: filters.start_date,
        end_date: filters.end_date,
        ...(filters.employee_id ? { employee_id: String(filters.employee_id) } : {}),
        ...(filters.department_id ? { department_id: String(filters.department_id) } : {}),
        ...(filters.designation_id ? { designation_id: String(filters.designation_id) } : {}),
        ...(filters.search ? { search: filters.search } : {}),
    }).toString();

    return (
        <AppLayout>
            <Head title="HR Reports" />

            <PageHeader
                title="HR & Workforce Reports"
                description="Live Attendance payable days, late/half-day deductions, working hours, and Leave quota utilization analytics."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Reports' },
                ]}
            />

            <div className="space-y-4">
                <Card className="p-3.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="w-40">
                            <DatePicker
                                value={startDate}
                                onStringChange={(ymd) => {
                                    setStartDate(ymd);
                                    applyFilters({ start_date: ymd });
                                }}
                            />
                        </div>
                        <span className="text-xs text-muted-foreground">to</span>
                        <div className="w-40">
                            <DatePicker
                                value={endDate}
                                onStringChange={(ymd) => {
                                    setEndDate(ymd);
                                    applyFilters({ end_date: ymd });
                                }}
                            />
                        </div>

                        <div className="w-56">
                            <Combobox
                                value={filters.employee_id ? String(filters.employee_id) : 'all'}
                                onValueChange={(v) => applyFilters({ employee_id: v === 'all' || !v ? null : Number(v) })}
                                options={[
                                    { value: 'all', label: 'All Employees' },
                                    ...options.employees.map((e) => ({
                                        value: String(e.id),
                                        label: `${e.name} (${e.code})`,
                                    })),
                                ]}
                                placeholder="All Employees"
                            />
                        </div>

                        <Select
                            value={filters.department_id ? String(filters.department_id) : 'all'}
                            onValueChange={(v) => applyFilters({ department_id: v === 'all' ? null : Number(v) })}
                        >
                            <SelectTrigger className="h-9 w-44 text-xs">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {options.departments.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <form
                            className="relative w-48"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search });
                            }}
                        >
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name / ID..."
                                className="h-9 pl-8 text-xs"
                            />
                        </form>

                        {(filters.employee_id || filters.department_id || filters.search) && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    applyFilters({ employee_id: null, department_id: null, designation_id: null, search: '' });
                                }}
                            >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                Reset
                            </Button>
                        )}
                    </div>
                </Card>

                <Tabs value={activeTab} onValueChange={switchTab} className="space-y-4">
                    <TabsList aria-label="HR report categories" className="w-fit max-w-full">
                        {can.attendance_report && (
                            <TabsTrigger value="attendance">
                                <Clock className="h-3.5 w-3.5" />
                                Attendance Report ({attendanceReport.rows.length})
                            </TabsTrigger>
                        )}
                        {can.leave_report && (
                            <TabsTrigger value="leaves">
                                <Calendar className="h-3.5 w-3.5" />
                                Leave Report ({leaveReport.rows.length})
                            </TabsTrigger>
                        )}
                    </TabsList>

                    {can.attendance_report && (
                        <TabsContent value="attendance">
                            <AttendanceReportPanel
                                report={attendanceReport}
                                exportUrl={`/reports/attendance/export?${queryParams}`}
                            />
                        </TabsContent>
                    )}

                    {can.leave_report && (
                        <TabsContent value="leaves">
                            <LeaveReportPanel
                                report={leaveReport}
                                startDate={filters.start_date}
                                endDate={filters.end_date}
                                exportUrl={`/reports/leaves/export?${queryParams}`}
                            />
                        </TabsContent>
                    )}
                </Tabs>
            </div>
        </AppLayout>
    );
}
