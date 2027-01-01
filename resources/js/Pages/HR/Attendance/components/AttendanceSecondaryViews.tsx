import { Link } from '@inertiajs/react';
import { ExternalLink, Eye, Fingerprint, Plus } from 'lucide-react';
import { EmptyState } from '@/components/erp/EmptyState';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import {
    formatSourceLabel,
    type AttendancePageProps,
    type ByMemberData,
    type MapLocationRow,
    type TodayRow,
} from '../types';

export function AttendanceSecondaryViews({
    view,
    byMemberData,
    mapLocations,
    mapDate,
    todayOverview,
    todayDateFormatted,
    todayStats,
    canAdd,
    onMapDateChange,
    onOpenDayDetail,
    onOpenMark,
}: {
    view: 'by_member' | 'by_map_location' | 'today';
    byMemberData: ByMemberData | null;
    mapLocations: MapLocationRow[];
    mapDate: string;
    todayOverview: TodayRow[];
    todayDateFormatted?: string;
    todayStats: AttendancePageProps['todayStats'];
    canAdd: boolean;
    onMapDateChange: (ymd: string) => void;
    onOpenDayDetail: (userId: number, dateStr: string) => void;
    onOpenMark: (userId: number, dateStr: string) => void;
}) {
    if (view === 'by_map_location') {
        return (
            <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">GPS Clock-In Locations ({mapDate})</h3>
                        <p className="text-xs text-muted-foreground">
                            View geo-tagged mobile and web attendance punches for the selected date.
                        </p>
                    </div>
                    <div className="w-44">
                        <DatePicker value={mapDate} onStringChange={onMapDateChange} />
                    </div>
                </div>
                {mapLocations.length === 0 ? (
                    <EmptyState
                        title="No GPS coordinates recorded"
                        description={`No geo-tagged attendance records were captured on ${mapDate}.`}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2">Employee</th>
                                    <th className="px-3 py-2">Department</th>
                                    <th className="px-3 py-2">Clock In / Out</th>
                                    <th className="px-3 py-2">Coordinates</th>
                                    <th className="px-3 py-2 text-right">Map</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {mapLocations.map((loc) => (
                                    <tr key={loc.id} className="hover:bg-muted/30">
                                        <td className="px-3 py-2 font-medium">{loc.employee}</td>
                                        <td className="px-3 py-2">{loc.department}</td>
                                        <td className="px-3 py-2 tabular-nums">
                                            {loc.clock_in} – {loc.clock_out || 'Active'}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px]">
                                            {loc.latitude}, {loc.longitude}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <a
                                                href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                            >
                                                Open Map <ExternalLink className="h-3 w-3" />
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        );
    }

    if (view === 'today') {
        return (
            <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-foreground">
                        Live Daily Roll-Call — {todayDateFormatted ?? 'Today'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="success">Present: {todayStats.present}</Badge>
                        <Badge variant="warning">Late: {todayStats.late}</Badge>
                        <Badge variant="info">On Leave: {todayStats.on_leave}</Badge>
                        <Badge variant="danger">Absent: {todayStats.absent}</Badge>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2.5">Employee</th>
                                <th className="px-4 py-2.5">Department</th>
                                <th className="px-4 py-2.5">Designation</th>
                                <th className="px-4 py-2.5">Status</th>
                                <th className="px-4 py-2.5">Clock In</th>
                                <th className="px-4 py-2.5">Clock Out</th>
                                <th className="px-4 py-2.5">Source / Location</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {todayOverview.map((row) => (
                                <tr key={row.user_id} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5">
                                        <div className="flex items-center gap-2.5">
                                            <Avatar className="h-7 w-7">
                                                {row.image_url && <AvatarImage src={row.image_url} alt={row.name} />}
                                                <AvatarFallback>{row.initials}</AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <Link
                                                    href={`/employees/${row.employee_id}`}
                                                    className="font-medium text-foreground hover:text-primary hover:underline"
                                                >
                                                    {row.name}
                                                </Link>
                                                <div className="text-[10px] text-muted-foreground">{row.employee_code}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5">{row.department}</td>
                                    <td className="px-4 py-2.5">{row.designation}</td>
                                    <td className="px-4 py-2.5">
                                        <Badge
                                            variant={
                                                row.status === 'Present'
                                                    ? 'success'
                                                    : row.status === 'Late' || row.status === 'Half Day'
                                                    ? 'warning'
                                                    : row.status.startsWith('On Leave')
                                                    ? 'info'
                                                    : row.status === 'Absent'
                                                    ? 'danger'
                                                    : 'secondary'
                                            }
                                        >
                                            {row.status}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-2.5 tabular-nums">{row.clock_in}</td>
                                    <td className="px-4 py-2.5 tabular-nums">{row.clock_out}</td>
                                    <td className="px-4 py-2.5 capitalize">
                                        {row.source !== '-' ? (
                                            <span className="inline-flex items-center gap-1">
                                                {row.is_biometric && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />}
                                                {formatSourceLabel(row.source, row.is_biometric)} • {row.working_from}
                                            </span>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        );
    }

    if (!byMemberData) {
        return (
            <EmptyState
                title="Select an employee"
                description="Choose an employee from the filter bar above to inspect their daily attendance sheet."
            />
        );
    }

    return (
        <div className="space-y-4">
            <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                        {byMemberData.image_url && <AvatarImage src={byMemberData.image_url} alt={byMemberData.name} />}
                        <AvatarFallback>{byMemberData.initials}</AvatarFallback>
                    </Avatar>
                    <div>
                        <div className="flex items-center gap-2">
                            <Link
                                href={`/employees/${byMemberData.employee_id}`}
                                className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                            >
                                {byMemberData.name}
                            </Link>
                            <Badge variant="secondary" className="text-[10px]">{byMemberData.employee_code}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {byMemberData.designation} • {byMemberData.department} • Total Worked:{' '}
                            <strong className="text-foreground">{byMemberData.total_hours_formatted}</strong>
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                    <Badge variant="success">Present: {byMemberData.totals.present}</Badge>
                    <Badge variant="warning">Late: {byMemberData.totals.late}</Badge>
                    <Badge variant="outline">Half Day: {byMemberData.totals.half_day}</Badge>
                    <Badge variant="info">Leave: {byMemberData.totals.leave}</Badge>
                    <Badge variant="secondary">Holidays/Off: {byMemberData.totals.holiday + byMemberData.totals.day_off}</Badge>
                    <Badge variant="danger">Absent: {byMemberData.totals.absent}</Badge>
                    <Badge variant="default">Payable: {byMemberData.totals.payable_days}/{byMemberData.totals.total_days}</Badge>
                </div>
            </Card>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2.5">Date</th>
                                <th className="px-4 py-2.5">Status</th>
                                <th className="px-4 py-2.5">Clock In (PKT)</th>
                                <th className="px-4 py-2.5">Clock Out (PKT)</th>
                                <th className="px-4 py-2.5">Hours</th>
                                <th className="px-4 py-2.5">Source / Location</th>
                                <th className="px-4 py-2.5 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {byMemberData.entries.map((entry) => (
                                <tr key={entry.date} className="hover:bg-muted/30">
                                    <td className="px-4 py-2 font-medium text-foreground whitespace-nowrap">{entry.date_formatted}</td>
                                    <td className="px-4 py-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <Badge
                                                variant={
                                                    entry.status === 'present'
                                                        ? 'success'
                                                        : entry.status === 'late' || entry.status === 'half_day'
                                                        ? 'warning'
                                                        : entry.status === 'absent'
                                                        ? 'danger'
                                                        : entry.status === 'leave'
                                                        ? 'info'
                                                        : 'secondary'
                                                }
                                                className="capitalize"
                                            >
                                                {entry.status.replace('_', ' ')}
                                            </Badge>
                                            {entry.occasion && (
                                                <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                                                    {entry.occasion}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-2 tabular-nums">{entry.clock_in}</td>
                                    <td className="px-4 py-2 tabular-nums">{entry.clock_out}</td>
                                    <td className="px-4 py-2 tabular-nums font-medium">{entry.hours}</td>
                                    <td className="px-4 py-2">
                                        {entry.attendance_id ? (
                                            <span className="inline-flex items-center gap-1 text-muted-foreground capitalize">
                                                {entry.is_biometric && <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />}
                                                {formatSourceLabel(entry.source, entry.is_biometric)} • {entry.working_from}
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2 text-right">
                                        {entry.attendance_id ? (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 text-xs"
                                                onClick={() => onOpenDayDetail(byMemberData.user_id, entry.date)}
                                            >
                                                <Eye className="h-3.5 w-3.5" /> Details
                                            </Button>
                                        ) : canAdd && entry.status !== 'before_joining' ? (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 text-xs"
                                                onClick={() => onOpenMark(byMemberData.user_id, entry.date)}
                                            >
                                                <Plus className="h-3.5 w-3.5" /> Mark
                                            </Button>
                                        ) : null}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
