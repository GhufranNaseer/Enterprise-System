import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Award,
    Cake,
    Calendar,
    CalendarCheck2,
    Clock,
    Plus,
    RefreshCw,
    Users,
} from 'lucide-react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type DashboardTab = 'overview' | 'hr' | 'my-space';
type DashboardRange = '7d' | '30d' | '90d' | '6m';

interface DashboardProps {
    filters: { tab: DashboardTab; range: DashboardRange };
    kpis: {
        activeEmployees: number;
        departments: number;
        todayAttendance: number;
        todayLate: number;
        attendanceInRange: number;
        lateInRange: number;
        halfDayInRange: number;
        pendingLeaves: number;
        approvedLeavesInRange: number;
        rejectedLeavesInRange: number;
        upcomingHolidaysCount: number;
    };
    attendanceTrend: Array<{ label: string; present: number; late: number; halfDay: number }>;
    departmentHeadcount: Array<{ department: string; count: number }>;
    leaveStatusBreakdown: Array<{ status: string; count: number }>;
    pendingLeaves: Array<{
        id: number;
        employeeName: string;
        employeeImage: string | null;
        userId: number;
        leaveType: string;
        color: string;
        date: string | null;
        duration: string;
        reason: string;
    }>;
    recentLeaves: Array<{
        id: number;
        employeeName: string;
        employeeImage: string | null;
        userId: number;
        leaveType: string;
        date: string | null;
        status: string;
        duration: string;
    }>;
    upcomingHolidays: Array<{
        id: number;
        occasion: string;
        date: string | null;
        dateLabel: string | null;
        daysAway: number;
    }>;
    upcomingBirthdays: Array<{
        id: number;
        userId: number;
        name: string;
        image: string | null;
        department: string;
        date: string;
        daysAway: number;
    }>;
    workAnniversaries: Array<{
        id: number;
        userId: number;
        name: string;
        image: string | null;
        department: string;
        date: string;
        daysAway: number;
        years: number | null;
    }>;
    lifecycleAlerts: Array<{
        id: string;
        userId: number;
        name: string;
        image: string | null;
        department: string;
        label: string;
        date: string;
        daysAway: number;
    }>;
    shifts: Array<{
        id: number;
        name: string;
        startTime: string | null;
        endTime: string | null;
        lateMarkAfter: number | null;
        halfDayMark: string | null;
    }>;
    mySpace: {
        quotas: Array<{
            id: number;
            leaveType: string;
            color: string;
            allowed: number;
            used: number;
            remaining: number;
        }>;
        attendance: Array<{
            id: number;
            date: string | null;
            clockIn: string | null;
            clockOut: string;
            late: boolean;
            halfDay: boolean;
            workFrom: string;
        }>;
        leaves: Array<{
            id: number;
            leaveType: string;
            date: string | null;
            status: string;
            duration: string;
        }>;
    };
    meta: {
        rangeLabel: string;
        latestAttendanceDate: string | null;
    };
}

function initials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'U';
}

function leaveStatusVariant(status: string): 'success' | 'warning' | 'danger' | 'outline' {
    switch (status.toLowerCase()) {
        case 'approved':
            return 'success';
        case 'rejected':
            return 'danger';
        case 'pending':
            return 'warning';
        default:
            return 'outline';
    }
}

export default function DashboardIndex({
    filters,
    kpis,
    attendanceTrend,
    departmentHeadcount,
    leaveStatusBreakdown,
    pendingLeaves,
    recentLeaves,
    upcomingHolidays,
    upcomingBirthdays,
    workAnniversaries,
    lifecycleAlerts,
    shifts,
    mySpace,
    meta,
}: DashboardProps) {
    const [loading, setLoading] = useState(false);

    const navigate = (next: Partial<{ tab: DashboardTab; range: DashboardRange }>) => {
        setLoading(true);
        router.get(
            '/dashboard',
            {
                tab: next.tab ?? filters.tab,
                range: next.range ?? filters.range,
            },
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoading(false),
            },
        );
    };

    const kpiCards = [
        {
            label: 'Active Employees',
            value: kpis.activeEmployees,
            meta: `${kpis.departments} departments`,
            icon: Users,
            href: '/employees',
        },
        {
            label: 'Pending Leaves',
            value: kpis.pendingLeaves,
            meta: `${kpis.approvedLeavesInRange} approved (${filters.range.toUpperCase()})`,
            icon: CalendarCheck2,
            href: '/leaves?status=pending',
            highlight: kpis.pendingLeaves > 0,
        },
        {
            label: `Attendance (${filters.range.toUpperCase()})`,
            value: kpis.attendanceInRange.toLocaleString(),
            meta: `${kpis.todayAttendance} logged today`,
            icon: Clock,
            href: '/attendance',
        },
        {
            label: `Late Arrivals (${filters.range.toUpperCase()})`,
            value: kpis.lateInRange.toLocaleString(),
            meta: `${kpis.halfDayInRange} half-days in range`,
            icon: AlertTriangle,
            href: '/attendance?late=1',
        },
    ];

    return (
        <AppLayout>
            <Head title="Dashboard" />

            <PageHeader
                title="Operations Dashboard"
                description={`Live workforce, attendance, and leave overview · ${meta.rangeLabel}`}
                breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Dashboard' }]}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Tabs value={filters.range} onValueChange={(v) => navigate({ range: v as DashboardRange })}>
                            <TabsList>
                                <TabsTrigger value="7d">7D</TabsTrigger>
                                <TabsTrigger value="30d">30D</TabsTrigger>
                                <TabsTrigger value="90d">90D</TabsTrigger>
                                <TabsTrigger value="6m">6M</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate({})}
                            disabled={loading}
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                        <Button size="sm" asChild>
                            <Link href="/leaves">
                                <Plus className="h-3.5 w-3.5" /> Apply Leave
                            </Link>
                        </Button>
                    </div>
                }
            />

            <div className="space-y-4">
                {/* Dashboard View Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Tabs value={filters.tab} onValueChange={(v) => navigate({ tab: v as DashboardTab })}>
                        <TabsList>
                            <TabsTrigger value="overview">Overview</TabsTrigger>
                            <TabsTrigger value="hr">HR Insights</TabsTrigger>
                            <TabsTrigger value="my-space">My Space</TabsTrigger>
                        </TabsList>
                    </Tabs>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { label: 'Employees', href: '/employees' },
                            { label: 'Leaves', href: '/leaves' },
                            { label: 'Attendance', href: '/attendance' },
                            { label: 'Shifts', href: '/shifts' },
                            { label: 'Holidays', href: '/holidays' },
                        ].map((link) => (
                            <Button key={link.href} variant="outline" size="sm" className="h-7 text-[11px]" asChild>
                                <Link href={link.href}>{link.label}</Link>
                            </Button>
                        ))}
                    </div>
                </div>

                {/* Historical snapshot notice when today has no logs */}
                {kpis.todayAttendance === 0 && meta.latestAttendanceDate && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                        <span>
                            No attendance records logged today yet. Latest attendance entry in the database is{' '}
                            <strong>{meta.latestAttendanceDate}</strong> — try switching to <strong>90D</strong> or{' '}
                            <strong>6M</strong> to inspect historical trends.
                        </span>
                        {filters.range !== '6m' && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-6 text-[11px] border-amber-500/40"
                                onClick={() => navigate({ range: '6m' })}
                            >
                                View 6M
                            </Button>
                        )}
                    </div>
                )}

                {loading ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            {[0, 1, 2, 3].map((i) => (
                                <Card key={i}>
                                    <CardContent className="p-4 space-y-2">
                                        <Skeleton className="h-3 w-24" />
                                        <Skeleton className="h-7 w-16" />
                                        <Skeleton className="h-2.5 w-28" />
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                            <Card className="xl:col-span-2">
                                <CardContent className="p-4">
                                    <Skeleton className="h-64 w-full" />
                                </CardContent>
                            </Card>
                            <Card>
                                <CardContent className="p-4 space-y-3">
                                    {[0, 1, 2, 3, 4].map((i) => (
                                        <Skeleton key={i} className="h-10 w-full" />
                                    ))}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* KPI Strip */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            {kpiCards.map((kpi) => {
                                const Icon = kpi.icon;
                                return (
                                    <Link key={kpi.label} href={kpi.href} className="block group">
                                        <Card className="h-full transition-colors group-hover:border-primary/40">
                                            <CardContent className="p-3.5 sm:p-4">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-medium text-muted-foreground truncate">
                                                        {kpi.label}
                                                    </span>
                                                    <Icon
                                                        className={`h-4 w-4 shrink-0 ${
                                                            kpi.highlight ? 'text-amber-500' : 'text-muted-foreground'
                                                        }`}
                                                    />
                                                </div>
                                                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                                                    <span className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight">
                                                        {kpi.value}
                                                    </span>
                                                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                                </div>
                                                <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                                                    {kpi.meta}
                                                </p>
                                            </CardContent>
                                        </Card>
                                    </Link>
                                );
                            })}
                        </div>

                        {/* TAB 1: OVERVIEW */}
                        {filters.tab === 'overview' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                                    <Card className="xl:col-span-2">
                                        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                            <div>
                                                <CardTitle className="text-sm">Attendance & Late Trend</CardTitle>
                                                <CardDescription className="text-xs">
                                                    Clock-ins vs late marks ({meta.rangeLabel})
                                                </CardDescription>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="pt-2">
                                            <div className="h-64 w-full">
                                                {attendanceTrend.some((p) => p.present > 0) ? (
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <AreaChart data={attendanceTrend}>
                                                            <defs>
                                                                <linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1">
                                                                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                                                                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                                                                </linearGradient>
                                                                <linearGradient id="lateFill" x1="0" y1="0" x2="0" y2="1">
                                                                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.22} />
                                                                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                                                                </linearGradient>
                                                            </defs>
                                                            <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                                                            <XAxis dataKey="label" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                                                            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} className="text-muted-foreground" />
                                                            <RechartsTooltip
                                                                contentStyle={{
                                                                    fontSize: 12,
                                                                    borderRadius: 8,
                                                                    border: '1px solid hsl(var(--border))',
                                                                    background: 'hsl(var(--card))',
                                                                }}
                                                            />
                                                            <Area
                                                                type="monotone"
                                                                dataKey="present"
                                                                name="Clock-ins"
                                                                stroke="#2563eb"
                                                                fill="url(#attFill)"
                                                                strokeWidth={2}
                                                            />
                                                            <Area
                                                                type="monotone"
                                                                dataKey="late"
                                                                name="Late"
                                                                stroke="#f59e0b"
                                                                fill="url(#lateFill)"
                                                                strokeWidth={2}
                                                            />
                                                        </AreaChart>
                                                    </ResponsiveContainer>
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                                                        No attendance records in this range. Try selecting 90D or 6M.
                                                    </div>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                            <div>
                                                <CardTitle className="text-sm">Pending Leave Queue</CardTitle>
                                                <CardDescription className="text-xs">
                                                    {kpis.pendingLeaves} awaiting action
                                                </CardDescription>
                                            </div>
                                            <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                                                <Link href="/leaves">View all</Link>
                                            </Button>
                                        </CardHeader>
                                        <CardContent className="space-y-2.5 pt-2">
                                            {pendingLeaves.length === 0 ? (
                                                <p className="py-8 text-center text-xs text-muted-foreground">
                                                    All caught up — no pending leave requests.
                                                </p>
                                            ) : (
                                                pendingLeaves.map((item) => (
                                                    <div
                                                        key={item.id}
                                                        className="flex items-start gap-2.5 rounded-md border border-border p-2.5 hover:bg-muted/40 transition-colors"
                                                    >
                                                        <Avatar className="h-7 w-7 shrink-0">
                                                            {item.employeeImage && (
                                                                <AvatarImage src={item.employeeImage} alt={item.employeeName} />
                                                            )}
                                                            <AvatarFallback className="text-[10px]">
                                                                {initials(item.employeeName)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <Link
                                                                    href={`/employees/${item.userId}`}
                                                                    className="truncate text-xs font-medium hover:underline"
                                                                >
                                                                    {item.employeeName}
                                                                </Link>
                                                                <span className="shrink-0 text-[10px] text-muted-foreground">
                                                                    {item.date}
                                                                </span>
                                                            </div>
                                                            <div className="mt-0.5 flex items-center gap-1.5">
                                                                <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                                                                    {item.leaveType}
                                                                </Badge>
                                                                <span className="text-[10px] text-muted-foreground capitalize">
                                                                    {item.duration.replace('_', ' ')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                    <Card className="lg:col-span-2">
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm">Headcount by Department</CardTitle>
                                            <CardDescription className="text-xs">
                                                Active employees across top departments
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="pt-2">
                                            <div className="h-60 w-full">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={departmentHeadcount} layout="vertical" margin={{ left: 16 }}>
                                                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={false} />
                                                        <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                                                        <YAxis
                                                            type="category"
                                                            dataKey="department"
                                                            width={120}
                                                            tick={{ fontSize: 11 }}
                                                        />
                                                        <RechartsTooltip
                                                            contentStyle={{
                                                                fontSize: 12,
                                                                borderRadius: 8,
                                                                border: '1px solid hsl(var(--border))',
                                                                background: 'hsl(var(--card))',
                                                            }}
                                                        />
                                                        <Bar dataKey="count" name="Employees" fill="#2563eb" radius={[0, 4, 4, 0]} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                            <div>
                                                <CardTitle className="text-sm">Upcoming Holidays</CardTitle>
                                                <CardDescription className="text-xs">Company calendar</CardDescription>
                                            </div>
                                            <Calendar className="h-4 w-4 text-muted-foreground" />
                                        </CardHeader>
                                        <CardContent className="space-y-2 pt-2">
                                            {upcomingHolidays.length === 0 ? (
                                                <p className="py-6 text-center text-xs text-muted-foreground">
                                                    No upcoming holidays scheduled.
                                                </p>
                                            ) : (
                                                upcomingHolidays.map((h) => (
                                                    <div
                                                        key={h.id}
                                                        className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="truncate text-xs font-medium">{h.occasion}</div>
                                                            <div className="text-[11px] text-muted-foreground">{h.dateLabel}</div>
                                                        </div>
                                                        <Badge variant="outline" className="shrink-0 text-[10px]">
                                                            {h.daysAway === 0 ? 'Today' : `${h.daysAway}d`}
                                                        </Badge>
                                                    </div>
                                                ))
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: HR INSIGHTS */}
                        {filters.tab === 'hr' && (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <Card>
                                    <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                        <div>
                                            <CardTitle className="text-sm">Upcoming Birthdays</CardTitle>
                                            <CardDescription className="text-xs">Next 30 days</CardDescription>
                                        </div>
                                        <Cake className="h-4 w-4 text-muted-foreground" />
                                    </CardHeader>
                                    <CardContent className="space-y-2 pt-2">
                                        {upcomingBirthdays.length === 0 ? (
                                            <p className="py-6 text-center text-xs text-muted-foreground">
                                                No birthdays in the next 30 days.
                                            </p>
                                        ) : (
                                            upcomingBirthdays.map((b) => (
                                                <div key={b.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Avatar className="h-7 w-7">
                                                            {b.image && <AvatarImage src={b.image} alt={b.name} />}
                                                            <AvatarFallback className="text-[10px]">{initials(b.name)}</AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <Link href={`/employees/${b.userId}`} className="truncate text-xs font-medium hover:underline block">
                                                                {b.name}
                                                            </Link>
                                                            <span className="text-[11px] text-muted-foreground truncate block">{b.department}</span>
                                                        </div>
                                                    </div>
                                                    <Badge variant="secondary" className="shrink-0 text-[10px]">{b.date}</Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                        <div>
                                            <CardTitle className="text-sm">Work Anniversaries</CardTitle>
                                            <CardDescription className="text-xs">Next 30 days</CardDescription>
                                        </div>
                                        <Award className="h-4 w-4 text-muted-foreground" />
                                    </CardHeader>
                                    <CardContent className="space-y-2 pt-2">
                                        {workAnniversaries.length === 0 ? (
                                            <p className="py-6 text-center text-xs text-muted-foreground">
                                                No work anniversaries in the next 30 days.
                                            </p>
                                        ) : (
                                            workAnniversaries.map((w) => (
                                                <div key={w.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Avatar className="h-7 w-7">
                                                            {w.image && <AvatarImage src={w.image} alt={w.name} />}
                                                            <AvatarFallback className="text-[10px]">{initials(w.name)}</AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <Link href={`/employees/${w.userId}`} className="truncate text-xs font-medium hover:underline block">
                                                                {w.name}
                                                            </Link>
                                                            <span className="text-[11px] text-muted-foreground truncate block">
                                                                {w.years ? `${w.years} yr${w.years === 1 ? '' : 's'} · ` : ''}
                                                                {w.department}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <Badge variant="outline" className="shrink-0 text-[10px]">{w.date}</Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-2">
                                        <CardTitle className="text-sm">Probation, Contracts & Notice</CardTitle>
                                        <CardDescription className="text-xs">Milestones within next 45 days</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-2 pt-2">
                                        {lifecycleAlerts.length === 0 ? (
                                            <p className="py-6 text-center text-xs text-muted-foreground">
                                                No upcoming contract, probation, or notice milestones.
                                            </p>
                                        ) : (
                                            lifecycleAlerts.map((a) => (
                                                <div key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5">
                                                    <div className="min-w-0">
                                                        <Link href={`/employees/${a.userId}`} className="truncate text-xs font-medium hover:underline block">
                                                            {a.name}
                                                        </Link>
                                                        <span className="text-[11px] text-muted-foreground">{a.label} · {a.date}</span>
                                                    </div>
                                                    <Badge variant="secondary" className="shrink-0 text-[10px]">{a.daysAway}d</Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-2">
                                        <CardTitle className="text-sm">Leave Status Summary & Shifts</CardTitle>
                                        <CardDescription className="text-xs">
                                            {leaveStatusBreakdown.map((x) => `${x.status}: ${x.count}`).join(' · ')}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-2 pt-2">
                                        {shifts.map((s) => (
                                            <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2">
                                                <div>
                                                    <div className="text-xs font-medium">{s.name}</div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {s.startTime ?? '—'} → {s.endTime ?? '—'}
                                                    </div>
                                                </div>
                                                <Badge variant="outline" className="text-[10px]">
                                                    Grace: {s.lateMarkAfter ?? 0}m
                                                </Badge>
                                            </div>
                                        ))}
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        {/* TAB 3: MY SPACE */}
                        {filters.tab === 'my-space' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    {mySpace.quotas.length === 0 ? (
                                        <Card className="sm:col-span-2 lg:col-span-4">
                                            <CardContent className="p-6 text-center text-xs text-muted-foreground">
                                                No visible leave quota cards configured for your account.
                                            </CardContent>
                                        </Card>
                                    ) : (
                                        mySpace.quotas.map((q) => (
                                            <Card key={q.id}>
                                                <CardContent className="p-3.5 space-y-1.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-medium truncate">{q.leaveType}</span>
                                                        <span
                                                            className="h-2.5 w-2.5 rounded-full shrink-0"
                                                            style={{ backgroundColor: q.color }}
                                                        />
                                                    </div>
                                                    <div className="text-xl font-semibold tabular-nums">
                                                        {q.remaining}{' '}
                                                        <span className="text-xs font-normal text-muted-foreground">
                                                            / {q.allowed} left
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Used this year: {q.used}
                                                    </p>
                                                </CardContent>
                                            </Card>
                                        ))
                                    )}
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    <Card>
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-sm">My Recent Attendance</CardTitle>
                                            <CardDescription className="text-xs">Last 6 clock-in logs</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-2 pt-2">
                                            {mySpace.attendance.length === 0 ? (
                                                <p className="py-6 text-center text-xs text-muted-foreground">
                                                    No attendance logs recorded for your account.
                                                </p>
                                            ) : (
                                                mySpace.attendance.map((a) => (
                                                    <div key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 text-xs">
                                                        <div>
                                                            <div className="font-medium">{a.date}</div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {a.clockIn} → {a.clockOut} · {a.workFrom}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1">
                                                            {a.late && <Badge variant="secondary" className="text-[10px]">Late</Badge>}
                                                            {a.halfDay && <Badge variant="outline" className="text-[10px]">Half Day</Badge>}
                                                            {!a.late && !a.halfDay && <Badge variant="default" className="text-[10px]">On Time</Badge>}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                            <div>
                                                <CardTitle className="text-sm">My Recent Leaves</CardTitle>
                                                <CardDescription className="text-xs">Latest 6 requests</CardDescription>
                                            </div>
                                            <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                                                <Link href="/leaves">Manage</Link>
                                            </Button>
                                        </CardHeader>
                                        <CardContent className="space-y-2 pt-2">
                                            {mySpace.leaves.length === 0 ? (
                                                <p className="py-6 text-center text-xs text-muted-foreground">
                                                    No leave requests yet.
                                                </p>
                                            ) : (
                                                mySpace.leaves.map((l) => (
                                                    <div key={l.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 text-xs">
                                                        <div>
                                                            <div className="font-medium">{l.leaveType}</div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {l.date} · {l.duration.replace('_', ' ')}
                                                            </div>
                                                        </div>
                                                        <Badge variant={leaveStatusVariant(l.status)} className="text-[10px] capitalize">
                                                            {l.status}
                                                        </Badge>
                                                    </div>
                                                ))
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        )}

                        {/* Recent Leave Activity Footer (shown on Overview) */}
                        {filters.tab === 'overview' && recentLeaves.length > 0 && (
                            <Card>
                                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                                    <div>
                                        <CardTitle className="text-sm">Recent Leave Activity</CardTitle>
                                        <CardDescription className="text-xs">
                                            Latest entries in {meta.rangeLabel.toLowerCase()}
                                        </CardDescription>
                                    </div>
                                    <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                                        <Link href="/leaves">Open Leaves</Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="pt-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                        {recentLeaves.map((l) => (
                                            <div key={l.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2">
                                                <div className="min-w-0">
                                                    <Link href={`/employees/${l.userId}`} className="truncate text-xs font-medium hover:underline block">
                                                        {l.employeeName}
                                                    </Link>
                                                    <span className="text-[11px] text-muted-foreground truncate block">
                                                        {l.leaveType} · {l.date}
                                                    </span>
                                                </div>
                                                <Badge variant={leaveStatusVariant(l.status)} className="shrink-0 text-[10px] capitalize">
                                                    {l.status}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
