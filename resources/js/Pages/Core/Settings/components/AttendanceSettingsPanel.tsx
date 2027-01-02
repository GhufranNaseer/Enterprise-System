import { useForm, usePage } from '@inertiajs/react';
import { Bell, Clock, MapPin, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { AttendanceSettingData, ShiftOption } from '../types';

const DAYS = [
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' },
    { value: 0, label: 'Sunday' },
];

export function AttendanceSettingsPanel({
    attendanceSetting,
    shifts,
}: {
    attendanceSetting: AttendanceSettingData;
    shifts: ShiftOption[];
}) {
    const { reportEmployees = [] } = usePage<{
        reportEmployees?: { id: number; name: string; email?: string; image?: string | null }[];
    }>().props;

    const form = useForm({
        ...attendanceSetting,
        halfday_mark_time: attendanceSetting.halfday_mark_time ?? '',
        ip_address: attendanceSetting.ip_address?.length ? attendanceSetting.ip_address : [''],
        monthly_report: attendanceSetting.monthly_report ?? true,
        monthly_report_roles: attendanceSetting.monthly_report_roles ?? ['admin', 'human-resource'],
        selected_report_employees: (attendanceSetting as AttendanceSettingData & { selected_report_employees?: number[] }).selected_report_employees ?? [],
        qr_code: Boolean((attendanceSetting as AttendanceSettingData & { qr_code?: boolean }).qr_code),
        default_shift_id: attendanceSetting.default_shift_id ? String(attendanceSetting.default_shift_id) : 'none',
    });

    const toggleOpenDay = (day: number) => {
        const exists = form.data.office_open_days.includes(day);
        form.setData(
            'office_open_days',
            exists ? form.data.office_open_days.filter((d) => d !== day) : [...form.data.office_open_days, day],
        );
    };

    const addIpField = () => form.setData('ip_address', [...form.data.ip_address, '']);
    const updateIpField = (idx: number, val: string) => {
        const copy = [...form.data.ip_address];
        copy[idx] = val;
        form.setData('ip_address', copy);
    };
    const removeIpField = (idx: number) => {
        const next = form.data.ip_address.filter((_, i) => i !== idx);
        form.setData('ip_address', next.length > 0 ? next : ['']);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            ip_address: data.ip_address.map((v) => v.trim()).filter(Boolean),
            default_shift_id: data.default_shift_id === 'none' ? null : Number(data.default_shift_id),
        }));
        form.post('/settings/attendance', {
            preserveScroll: true,
            onSuccess: () => toast.success('Attendance settings saved.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to save attendance settings.'),
        });
    };

    return (
        <form onSubmit={submit} className="space-y-4 max-w-5xl">
            {/* 1. Shift, Timings & Payable Deduction Ratios */}
            <Card className="p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                    <Clock className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">Shift Timings &amp; Payable Deduction Policy</h3>
                        <p className="text-xs text-muted-foreground">
                            Controls late grace minutes, half-day threshold, and monthly Net Payable Days deductions.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                    <div className="space-y-1.5">
                        <Label>Default Employee Shift</Label>
                        <Select value={form.data.default_shift_id} onValueChange={(v) => form.setData('default_shift_id', v)}>
                            <SelectTrigger className="h-9">
                                <SelectValue placeholder="Select default shift" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">None (Custom Timings)</SelectItem>
                                {shifts.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label>Office Start Time</Label>
                        <Input
                            type="time"
                            value={form.data.office_start_time}
                            onChange={(e) => form.setData('office_start_time', e.target.value)}
                            className="tabular-nums"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Office End Time</Label>
                        <Input
                            type="time"
                            value={form.data.office_end_time}
                            onChange={(e) => form.setData('office_end_time', e.target.value)}
                            className="tabular-nums"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Half-Day Mark Time</Label>
                        <Input
                            type="time"
                            value={form.data.halfday_mark_time}
                            onChange={(e) => form.setData('halfday_mark_time', e.target.value)}
                            className="tabular-nums"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                    <div className="space-y-1.5">
                        <Label>Late Grace (Minutes)</Label>
                        <Input
                            type="number"
                            min={0}
                            max={240}
                            value={form.data.late_mark_duration}
                            onChange={(e) => form.setData('late_mark_duration', Number(e.target.value))}
                            className="tabular-nums"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Lates per 1 Day Deduction</Label>
                        <Input
                            type="number"
                            min={1}
                            max={31}
                            value={form.data.late_mark_count_deduction}
                            onChange={(e) => form.setData('late_mark_count_deduction', Number(e.target.value))}
                            className="tabular-nums"
                        />
                        <p className="text-[11px] text-muted-foreground">e.g. 3 lates = 1 day deducted</p>
                    </div>
                    <div className="space-y-1.5">
                        <Label>Half-Days per 1 Day Deduction</Label>
                        <Input
                            type="number"
                            min={1}
                            max={31}
                            value={form.data.half_day_count_deduction}
                            onChange={(e) => form.setData('half_day_count_deduction', Number(e.target.value))}
                            className="tabular-nums"
                        />
                        <p className="text-[11px] text-muted-foreground">e.g. 2 half-days = 1 day deducted</p>
                    </div>
                    <div className="space-y-1.5">
                        <Label>Max Clock-ins / Day</Label>
                        <Input
                            type="number"
                            min={1}
                            max={10}
                            value={form.data.clockin_in_day}
                            onChange={(e) => form.setData('clockin_in_day', Number(e.target.value))}
                            className="tabular-nums"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Week Starts From</Label>
                        <Select value={String(form.data.week_start_from)} onValueChange={(v) => form.setData('week_start_from', v)}>
                            <SelectTrigger className="h-9">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {DAYS.map((d) => (
                                    <SelectItem key={d.value} value={String(d.value)}>
                                        {d.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label>Office Open Days</Label>
                    <div className="flex flex-wrap gap-2">
                        {DAYS.map((d) => {
                            const active = form.data.office_open_days.includes(d.value);
                            return (
                                <button
                                    key={d.value}
                                    type="button"
                                    onClick={() => toggleOpenDay(d.value)}
                                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                                        active
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    {d.label.slice(0, 3)}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </Card>

            {/* 2. Self Clock-In, Auto Clock-In & Shift Requests */}
            <Card className="p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                    <Bell className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">Employee Self-Service &amp; Reminders</h3>
                        <p className="text-xs text-muted-foreground">
                            Configure web clock-in access, automatic first-login punch, shift change requests, and reminder alerts.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Allow Employee Self Clock-In / Clock-Out</div>
                            <div className="text-[11px] text-muted-foreground">Employees can punch in/out from web portal</div>
                        </div>
                        <Switch
                            checked={form.data.employee_clock_in_out}
                            onCheckedChange={(v) => form.setData('employee_clock_in_out', v)}
                        />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Show Clock-In Button in Header / Dashboard</div>
                            <div className="text-[11px] text-muted-foreground">Display quick punch button when self clock-in is active</div>
                        </div>
                        <Switch
                            checked={form.data.show_clock_in_button}
                            onCheckedChange={(v) => form.setData('show_clock_in_button', v)}
                        />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Enable QR Code Clock-In</div>
                            <div className="text-[11px] text-muted-foreground">Show QR code clock-in option on the Attendance page</div>
                        </div>
                        <Switch
                            checked={Boolean(form.data.qr_code)}
                            onCheckedChange={(v) => form.setData('qr_code', v)}
                        />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Monthly Attendance Report</div>
                            <div className="text-[11px] text-muted-foreground">Send automated monthly summary to selected roles</div>
                        </div>
                        <Switch
                            checked={Boolean(form.data.monthly_report)}
                            onCheckedChange={(v) => form.setData('monthly_report', v)}
                        />
                    </div>
                    {form.data.monthly_report && (
                        <div className="space-y-3 rounded-lg border border-border p-3 sm:col-span-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-medium text-muted-foreground mr-1">Report Roles:</span>
                                {['admin', 'human-resource', 'System Admin', 'Project Manager'].map((roleName) => {
                                    const roles = form.data.monthly_report_roles ?? [];
                                    const active = roles.includes(roleName);
                                    return (
                                        <Button
                                            key={roleName}
                                            type="button"
                                            size="sm"
                                            variant={active ? 'default' : 'outline'}
                                            className="h-7 px-2.5 text-[11px]"
                                            onClick={() => {
                                                const next = active ? roles.filter((r) => r !== roleName) : [...roles, roleName];
                                                form.setData('monthly_report_roles', next);
                                            }}
                                        >
                                            {roleName}
                                        </Button>
                                    );
                                })}
                            </div>
                            <div className="space-y-2 border-t pt-2.5">
                                <span className="text-[11px] font-medium text-muted-foreground">Selected Report Recipients (Employees):</span>
                                <div className="max-w-xs">
                                    <Combobox
                                        value=""
                                        onValueChange={(v) => {
                                            const id = Number(v);
                                            if (!id) return;
                                            const current = form.data.selected_report_employees ?? [];
                                            if (!current.includes(id)) {
                                                form.setData('selected_report_employees', [...current, id]);
                                            }
                                        }}
                                        options={reportEmployees.map((emp) => ({
                                            value: String(emp.id),
                                            label: emp.name,
                                            sublabel: emp.email,
                                        }))}
                                        placeholder="Add employee recipient..."
                                        searchPlaceholder="Search employee..."
                                    />
                                </div>
                                {(form.data.selected_report_employees ?? []).length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {(form.data.selected_report_employees ?? []).map((empId) => {
                                            const emp = reportEmployees.find((e) => e.id === empId);
                                            return (
                                                <Badge key={empId} variant="secondary" className="text-[11px] gap-1">
                                                    {emp?.name ?? `User #${empId}`}
                                                    <button
                                                        type="button"
                                                        className="ml-1 hover:text-destructive"
                                                        onClick={() =>
                                                            form.setData(
                                                                'selected_report_employees',
                                                                (form.data.selected_report_employees ?? []).filter((id) => id !== empId),
                                                            )
                                                        }
                                                    >
                                                        ×
                                                    </button>
                                                </Badge>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Auto Clock-In Employee on First Sign In</div>
                            <div className="text-[11px] text-muted-foreground">Automatically mark clock-in when employee logs in</div>
                        </div>
                        <Switch checked={form.data.auto_clock_in} onCheckedChange={(v) => form.setData('auto_clock_in', v)} />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Allow Employee Shift Change Request</div>
                            <div className="text-[11px] text-muted-foreground">Permit employees to request roster shift swaps</div>
                        </div>
                        <Switch
                            checked={form.data.allow_shift_change}
                            onCheckedChange={(v) => form.setData('allow_shift_change', v)}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-1">
                    {form.data.auto_clock_in && (
                        <div className="space-y-1.5">
                            <Label>Auto Clock-In Default Location</Label>
                            <Select
                                value={form.data.auto_clock_in_location}
                                onValueChange={(v) => form.setData('auto_clock_in_location', v as 'office' | 'home')}
                            >
                                <SelectTrigger className="h-9">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="office">Office</SelectItem>
                                    <SelectItem value="home">Home</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Attendance Reminder Alert</div>
                            <div className="text-[11px] text-muted-foreground">Remind unpunched employees after shift start</div>
                        </div>
                        <Switch
                            checked={form.data.alert_after_status}
                            onCheckedChange={(v) => form.setData('alert_after_status', v)}
                        />
                    </div>

                    {form.data.alert_after_status && (
                        <div className="space-y-1.5">
                            <Label>Reminder Delay (Minutes)</Label>
                            <Input
                                type="number"
                                min={5}
                                max={720}
                                value={form.data.alert_after}
                                onChange={(e) => form.setData('alert_after', Number(e.target.value))}
                                className="tabular-nums"
                            />
                        </div>
                    )}
                </div>
            </Card>

            {/* 3. GPS Location, Radius & IP Whitelist Security */}
            <Card className="p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">Location, Geo-Radius &amp; IP Security</h3>
                        <p className="text-xs text-muted-foreground">
                            Restrict self clock-in by GPS coordinates, office radius (meters), or whitelisted office IP addresses.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div>
                                <div className="text-xs font-semibold text-foreground">Save Clock-In GPS Location</div>
                                <div className="text-[11px] text-muted-foreground">Record latitude &amp; longitude on punch</div>
                            </div>
                        </div>
                        <Switch
                            checked={form.data.save_current_location}
                            onCheckedChange={(v) => form.setData('save_current_location', v)}
                        />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Clock-In Radius Check</div>
                            <div className="text-[11px] text-muted-foreground">Enforce maximum distance from office</div>
                        </div>
                        <Switch checked={form.data.radius_check} onCheckedChange={(v) => form.setData('radius_check', v)} />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div>
                            <div className="text-xs font-semibold text-foreground">Clock-In IP Address Check</div>
                            <div className="text-[11px] text-muted-foreground">Allow punches only from listed IPs</div>
                        </div>
                        <Switch checked={form.data.ip_check} onCheckedChange={(v) => form.setData('ip_check', v)} />
                    </div>
                </div>

                {form.data.radius_check && (
                    <div className="max-w-xs space-y-1.5">
                        <Label>Allowed Radius (in Meters)</Label>
                        <Input
                            type="number"
                            min={10}
                            max={100000}
                            value={form.data.radius}
                            onChange={(e) => form.setData('radius', Number(e.target.value))}
                            className="tabular-nums"
                        />
                    </div>
                )}

                {form.data.ip_check && (
                    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold">Whitelisted Office IP Addresses</Label>
                            <Button type="button" variant="outline" size="sm" onClick={addIpField} className="h-7 text-xs">
                                <Plus className="mr-1 h-3 w-3" /> Add IP Address
                            </Button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {form.data.ip_address.map((ip, idx) => (
                                <div key={idx} className="flex items-center gap-1.5">
                                    <Input
                                        value={ip}
                                        onChange={(e) => updateIpField(idx, e.target.value)}
                                        placeholder="e.g. 203.0.113.15"
                                        className="font-mono text-xs"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => removeIpField(idx)}
                                        className="text-destructive hover:text-destructive shrink-0"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </Card>

            <div className="flex justify-end">
                <Button type="submit" disabled={form.processing}>
                    Save Attendance Settings
                </Button>
            </div>
        </form>
    );
}
