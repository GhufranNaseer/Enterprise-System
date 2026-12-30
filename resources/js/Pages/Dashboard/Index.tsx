import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    Calendar,
    CheckCircle2,
    Clock,
    Plus,
    SlidersHorizontal,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
    Area,
    AreaChart,
} from 'recharts';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    DASHBOARD_KPIS,
    PENDING_APPROVALS,
    RECENT_ACTIVITIES,
    RECENT_WORK_ORDERS,
    REVENUE_TREND_DATA,
    UPCOMING_EVENTS,
    WORK_ORDER_DISTRIBUTION,
} from '@/data/dashboard';

export default function DashboardIndex() {
    const [range, setRange] = useState<'7d' | '30d' | '6m'>('6m');

    return (
        <AppLayout>
            <Head title="Dashboard" />

            <PageHeader
                title="Operations Dashboard"
                description="Executive overview of active work orders, pending approvals, staff status, and upcoming exhibitions."
                breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'Dashboard' }]}
                actions={
                    <>
                        <Tabs value={range} onValueChange={(v) => setRange(v as '7d' | '30d' | '6m')}>
                            <TabsList>
                                <TabsTrigger value="7d">7D</TabsTrigger>
                                <TabsTrigger value="30d">30D</TabsTrigger>
                                <TabsTrigger value="6m">6M</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Button
                            variant="outline"
                            onClick={() => toast.info('Filter preferences connect in Phase 2.')}
                        >
                            <SlidersHorizontal /> Filter
                        </Button>
                        <Button asChild>
                            <Link href="/work-orders">
                                <Plus /> New Work Order
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="space-y-4">
                {/* Compact ERP KPI Strip */}
                <KpiStrip metrics={DASHBOARD_KPIS} />

                {/* Quick Action Bar */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground mr-1">
                        Quick Actions:
                    </span>
                    {[
                        { label: 'Apply Leave', href: '/leaves' },
                        { label: 'New Task', href: '/tasks' },
                        { label: 'Create PR', href: '/purchase-requests' },
                        { label: 'Add Lead', href: '/leads' },
                        { label: 'Submit Daily Report', href: '/daily-reports' },
                    ].map((action) => (
                        <Button key={action.label} variant="outline" size="sm" asChild>
                            <Link href={action.href}>
                                <Plus className="h-3 w-3" />
                                {action.label}
                            </Link>
                        </Button>
                    ))}
                </div>

                {/* Primary Charts Row */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                    <Card className="xl:col-span-2">
                        <CardHeader className="flex-row items-center justify-between space-y-0">
                            <div>
                                <CardTitle>Work Orders & Invoiced Trend</CardTitle>
                                <CardDescription>
                                    {range.toUpperCase()} overview (PKR Millions)
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={REVENUE_TREND_DATA}>
                                        <defs>
                                            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                                                <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={34} />
                                        <RechartsTooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--popover)',
                                                borderColor: 'var(--border)',
                                                borderRadius: 6,
                                                fontSize: 12,
                                            }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="invoiced"
                                            name="Invoiced (M)"
                                            stroke="#2563eb"
                                            strokeWidth={2}
                                            fill="url(#revFill)"
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex-row items-center justify-between space-y-0">
                            <div>
                                <CardTitle>Work Order Stages</CardTitle>
                                <CardDescription>Current pipeline count</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/work-orders">
                                    View <ArrowUpRight className="h-3 w-3" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={WORK_ORDER_DISTRIBUTION} layout="vertical" margin={{ left: 10 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                                        <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                                        <YAxis dataKey="stage" type="category" width={88} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                                        <RechartsTooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--popover)',
                                                borderColor: 'var(--border)',
                                                borderRadius: 6,
                                                fontSize: 12,
                                            }}
                                        />
                                        <Bar dataKey="count" name="Orders" fill="#2563eb" radius={[0, 4, 4, 0]} barSize={16} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Operational Tables & Queues Row */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                    {/* Recent Work Orders */}
                    <Card className="xl:col-span-2 overflow-hidden">
                        <CardHeader className="flex-row items-center justify-between space-y-0">
                            <div>
                                <CardTitle>Recent Work Orders</CardTitle>
                                <CardDescription>Latest active production jobs</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/work-orders">
                                    View all <ArrowUpRight className="h-3 w-3" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                        <th className="px-4 py-2.5">WO #</th>
                                        <th className="px-4 py-2.5">Client / Event</th>
                                        <th className="px-4 py-2.5 hidden sm:table-cell">Lead</th>
                                        <th className="px-4 py-2.5 hidden md:table-cell">Due</th>
                                        <th className="px-4 py-2.5 text-right">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {RECENT_WORK_ORDERS.map((wo) => (
                                        <tr key={wo.code} className="hover:bg-muted/30 transition-colors">
                                            <td className="px-4 py-2.5 font-mono text-[11px] font-medium text-foreground">
                                                {wo.code}
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <div className="font-medium text-foreground">{wo.client}</div>
                                                <div className="text-[11px] text-muted-foreground">{wo.event}</div>
                                            </td>
                                            <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">
                                                {wo.owner}
                                            </td>
                                            <td className="px-4 py-2.5 hidden md:table-cell text-muted-foreground tabular-nums">
                                                {wo.due}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                <Badge variant={wo.variant}>{wo.status}</Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    {/* Pending Approvals */}
                    <Card>
                        <CardHeader className="flex-row items-center justify-between space-y-0">
                            <div>
                                <CardTitle>Pending Approvals</CardTitle>
                                <CardDescription>Awaiting review</CardDescription>
                            </div>
                            <Badge variant="warning">{PENDING_APPROVALS.length}</Badge>
                        </CardHeader>
                        <div className="divide-y divide-border">
                            {PENDING_APPROVALS.map((item) => (
                                <Link
                                    key={item.id}
                                    href={item.href}
                                    className="flex flex-col gap-1 px-4 py-3 hover:bg-muted/40 transition-colors"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-[10px] font-medium text-muted-foreground">
                                            {item.code} · {item.module}
                                        </span>
                                        <Badge variant={item.variant}>{item.time}</Badge>
                                    </div>
                                    <span className="text-xs font-medium text-foreground">
                                        {item.title}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        Requested by {item.requestedBy}
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </Card>
                </div>

                {/* Events & Activity Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <Card>
                        <CardHeader className="flex-row items-center justify-between space-y-0">
                            <CardTitle className="flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                Upcoming Events
                            </CardTitle>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/events">Calendar</Link>
                            </Button>
                        </CardHeader>
                        <div className="divide-y divide-border">
                            {UPCOMING_EVENTS.map((ev) => (
                                <div key={ev.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <div className="min-w-0">
                                        <div className="text-xs font-medium text-foreground truncate">{ev.name}</div>
                                        <div className="text-[11px] text-muted-foreground truncate">
                                            {ev.venue} · {ev.halls}
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <div className="text-xs font-medium tabular-nums">{ev.date}</div>
                                        <Badge variant="outline" className="mt-0.5">{ev.status}</Badge>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-muted-foreground" />
                                Recent Activity
                            </CardTitle>
                        </CardHeader>
                        <div className="divide-y divide-border">
                            {RECENT_ACTIVITIES.map((act) => (
                                <div key={act.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs">
                                    <div className="flex items-start gap-2 min-w-0">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                                        <p className="text-muted-foreground leading-snug">
                                            <span className="font-medium text-foreground">{act.actor}</span>{' '}
                                            {act.action}{' '}
                                            <span className="font-medium text-foreground">{act.target}</span>
                                        </p>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                                        {act.time}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
