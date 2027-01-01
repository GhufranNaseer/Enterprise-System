import {
    Calendar,
    Clock,
    FileText,
    History,
    MapPin,
    RotateCcw,
    Search,
    UserCheck,
    Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { MONTHS, type AttendanceOptions, type AttendancePageProps, type ViewMode } from '../types';

export function AttendanceFilterBar({
    view,
    month,
    year,
    yearOptions,
    search,
    onSearchChange,
    filters,
    options,
    reportingTeamCount,
    canViewLogs,
    hasActiveFilters,
    onNavigate,
    onClearFilters,
}: {
    view: ViewMode;
    month: number;
    year: number;
    yearOptions: number[];
    search: string;
    onSearchChange: (v: string) => void;
    filters: AttendancePageProps['filters'];
    options: AttendanceOptions;
    reportingTeamCount: number;
    canViewLogs: boolean;
    hasActiveFilters: boolean;
    onNavigate: (params: Record<string, string | number | boolean | null | undefined>) => void;
    onClearFilters: () => void;
}) {
    const tabs: Array<{ key: ViewMode; label: string; icon: React.ReactNode }> = [
        { key: 'summary', label: 'Summary', icon: <Calendar className="h-3.5 w-3.5" /> },
        { key: 'by_member', label: 'By Member', icon: <UserCheck className="h-3.5 w-3.5" /> },
        { key: 'by_hour', label: 'By Hour', icon: <Clock className="h-3.5 w-3.5" /> },
        { key: 'list', label: 'List View', icon: <FileText className="h-3.5 w-3.5" /> },
        { key: 'by_map_location', label: 'Map Location', icon: <MapPin className="h-3.5 w-3.5" /> },
        { key: 'today', label: 'Today Overview', icon: <Users className="h-3.5 w-3.5" /> },
        ...(canViewLogs ? [{ key: 'audit_logs' as ViewMode, label: 'Audit Logs', icon: <History className="h-3.5 w-3.5" /> }] : []),
    ];

    return (
        <Card className="p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
                        {tabs.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => onNavigate({ view: tab.key, page: 1 })}
                                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                                    view === tab.key
                                        ? 'bg-background text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                {tab.icon}
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {(reportingTeamCount > 0 || filters.reporting_team) && (
                        <Button
                            type="button"
                            size="sm"
                            variant={filters.reporting_team ? 'default' : 'outline'}
                            className="h-8 text-xs"
                            onClick={() => onNavigate({ reporting_team: !filters.reporting_team, page: 1 })}
                        >
                            <Users className="h-3.5 w-3.5" />
                            Reporting Team
                            {reportingTeamCount > 0 && (
                                <span
                                    className={`ml-1 rounded-full px-1.5 text-[10px] font-semibold ${
                                        filters.reporting_team
                                            ? 'bg-primary-foreground/20 text-primary-foreground'
                                            : 'bg-muted text-muted-foreground'
                                    }`}
                                >
                                    {reportingTeamCount}
                                </span>
                            )}
                        </Button>
                    )}
                </div>

                {hasActiveFilters && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onClearFilters}
                        className="h-8 text-xs text-muted-foreground hover:text-foreground"
                    >
                        <RotateCcw className="h-3.5 w-3.5" /> Clear Filters
                    </Button>
                )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
                <form
                    className="relative"
                    onSubmit={(e) => {
                        e.preventDefault();
                        onNavigate({ search, page: 1 });
                    }}
                >
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder={view === 'audit_logs' ? 'Employee, device SN, IP...' : 'Search name or code...'}
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="h-8 pl-8 text-xs"
                    />
                </form>

                <Select value={String(month)} onValueChange={(v) => onNavigate({ month: Number(v), page: 1 })}>
                    <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Month" />
                    </SelectTrigger>
                    <SelectContent>
                        {MONTHS.map((m, idx) => (
                            <SelectItem key={m} value={String(idx + 1)}>
                                {m}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select value={String(year)} onValueChange={(v) => onNavigate({ year: Number(v), page: 1 })}>
                    <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                        {yearOptions.map((y) => (
                            <SelectItem key={y} value={String(y)}>
                                {y}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {options.employees.length > 1 && (
                    <Combobox
                        value={filters.employee_id ? String(filters.employee_id) : 'all'}
                        onValueChange={(v) => onNavigate({ employee_id: !v || v === 'all' ? '' : v, page: 1 })}
                        options={[
                            { value: 'all', label: 'All Employees' },
                            ...options.employees.map((emp) => ({
                                value: String(emp.id),
                                label: emp.name,
                                sublabel: emp.code ? (emp.designation ? `${emp.code} • ${emp.designation}` : emp.code) : undefined,
                                avatar: emp.image_url,
                                initials: emp.initials,
                            })),
                        ]}
                        placeholder="All Employees"
                        searchPlaceholder="Search employee..."
                    />
                )}

                <Select
                    value={filters.department_id ? String(filters.department_id) : 'all'}
                    onValueChange={(v) => onNavigate({ department_id: v === 'all' ? '' : v, page: 1 })}
                >
                    <SelectTrigger className="h-8 text-xs">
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

                <Select
                    value={filters.designation_id ? String(filters.designation_id) : 'all'}
                    onValueChange={(v) => onNavigate({ designation_id: v === 'all' ? '' : v, page: 1 })}
                >
                    <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="All Designations" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Designations</SelectItem>
                        {options.designations.map((d) => (
                            <SelectItem key={d.id} value={String(d.id)}>
                                {d.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {view === 'audit_logs' ? (
                    <div className="flex gap-1.5">
                        <Select value={filters.source || 'all'} onValueChange={(v) => onNavigate({ source: v, page: 1 })}>
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="All Sources" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Sources</SelectItem>
                                <SelectItem value="biometric">Biometric Device</SelectItem>
                                <SelectItem value="manual_admin">Manual Admin</SelectItem>
                                <SelectItem value="employee_self">Employee Self</SelectItem>
                                <SelectItem value="import">CSV Import</SelectItem>
                                <SelectItem value="bulk">Bulk Mark</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={filters.action_type || 'all'} onValueChange={(v) => onNavigate({ action_type: v, page: 1 })}>
                            <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="Action" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Actions</SelectItem>
                                <SelectItem value="created">Created</SelectItem>
                                <SelectItem value="updated">Updated</SelectItem>
                                <SelectItem value="deleted">Deleted</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                ) : (
                    <Select value={filters.flag || 'all'} onValueChange={(v) => onNavigate({ flag: v, page: 1 })}>
                        <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="All Flags" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Flags</SelectItem>
                            <SelectItem value="late">Late Only</SelectItem>
                            <SelectItem value="half_day">Half Day Only</SelectItem>
                        </SelectContent>
                    </Select>
                )}
            </div>
        </Card>
    );
}
