import { useForm, router } from '@inertiajs/react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { ShiftChangeRequestRow, ShiftRow } from '../types';

export function ShiftChangeRequestsPanel({
    requests,
    shifts,
    allowShiftChange,
}: {
    requests: ShiftChangeRequestRow[];
    shifts: ShiftRow[];
    allowShiftChange: boolean;
}) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const form = useForm({
        date: new Date().toISOString().slice(0, 10),
        requested_shift_id: '',
        reason: '',
    });

    const selectableShifts = shifts.filter((s) => !s.is_day_off);

    const submitRequest = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/shifts/change-requests', {
            preserveScroll: true,
            onSuccess: () => {
                setDrawerOpen(false);
                form.reset('reason');
                toast.success('Shift change request submitted.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to submit shift change request.'),
        });
    };

    const handleAction = (id: number, action: 'approve' | 'reject') => {
        router.post(`/shifts/change-requests/${id}/${action}`, {}, {
            preserveScroll: true,
            onSuccess: () => toast.success(action === 'approve' ? 'Shift change approved & roster updated.' : 'Shift change rejected.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Action failed.'),
        });
    };

    return (
        <div className="space-y-4">
            <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div>
                    <h3 className="text-sm font-semibold">Employee Shift Change Requests</h3>
                    <p className="text-xs text-muted-foreground">
                        {allowShiftChange
                            ? 'Employees can request a shift swap for specific dates; approved requests update the Shift Roster automatically.'
                            : 'Employee shift change requests are currently disabled in Attendance Settings.'}
                    </p>
                </div>
                {allowShiftChange && (
                    <Button size="sm" onClick={() => setDrawerOpen(true)}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Request Shift Change
                    </Button>
                )}
            </Card>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Shift Change Requests" tabIndex={0}>
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Employee</th>
                                <th className="px-4 py-2.5">Date</th>
                                <th className="px-4 py-2.5">Current Shift</th>
                                <th className="px-4 py-2.5">Requested Shift</th>
                                <th className="px-4 py-2.5">Reason</th>
                                <th className="px-4 py-2.5">Status</th>
                                <th className="px-4 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {requests.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                                        No shift change requests found.
                                    </td>
                                </tr>
                            ) : (
                                requests.map((r) => (
                                    <tr key={r.id} className="hover:bg-muted/20">
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6">
                                                    <AvatarImage src={r.employee_image_url || undefined} alt={r.employee_name} />
                                                    <AvatarFallback className="text-[10px]">
                                                        {r.employee_name.slice(0, 2).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="font-medium">{r.employee_name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5 tabular-nums">{r.date_label}</td>
                                        <td className="px-4 py-2.5 text-muted-foreground">{r.current_shift}</td>
                                        <td className="px-4 py-2.5">
                                            <Badge variant="outline" className="text-[10px]" style={{ borderColor: r.requested_shift_color }}>
                                                {r.requested_shift}
                                            </Badge>
                                        </td>
                                        <td className="max-w-xs truncate px-4 py-2.5 text-muted-foreground" title={r.reason}>
                                            {r.reason || '—'}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <Badge
                                                variant={r.status === 'accepted' ? 'default' : r.status === 'rejected' ? 'destructive' : 'secondary'}
                                                className="text-[10px] capitalize"
                                            >
                                                {r.status}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <div className="flex justify-end gap-1">
                                                {r.can_review && (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-7 px-2 text-[11px] text-emerald-600 dark:text-emerald-400"
                                                            onClick={() => handleAction(r.id, 'approve')}
                                                        >
                                                            <Check className="mr-1 h-3 w-3" /> Approve
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-7 px-2 text-[11px] text-destructive"
                                                            onClick={() => handleAction(r.id, 'reject')}
                                                        >
                                                            <X className="mr-1 h-3 w-3" /> Reject
                                                        </Button>
                                                    </>
                                                )}
                                                {r.can_delete && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7 text-destructive"
                                                        onClick={() =>
                                                            router.delete(`/shifts/change-requests/${r.id}`, {
                                                                preserveScroll: true,
                                                                onSuccess: () => toast.info('Request removed.'),
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                title="Request Shift Change"
                description="Submit a shift change request for approval by your reporting manager or HR."
            >
                <form onSubmit={submitRequest} className="space-y-4">
                    <div>
                        <Label className="text-xs">Date *</Label>
                        <DatePicker
                            value={form.data.date}
                            onChange={(v) => form.setData('date', v)}
                            className="mt-1"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Requested Shift *</Label>
                        <Select
                            value={form.data.requested_shift_id}
                            onValueChange={(v) => form.setData('requested_shift_id', v)}
                        >
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue placeholder="Select shift" />
                            </SelectTrigger>
                            <SelectContent>
                                {selectableShifts.map((s) => (
                                    <SelectItem key={s.id} value={String(s.id)}>
                                        {s.name} ({s.office_start_time} – {s.office_end_time})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Reason</Label>
                        <Textarea
                            rows={3}
                            value={form.data.reason}
                            onChange={(e) => form.setData('reason', e.target.value)}
                            placeholder="Explain why you need this shift change..."
                            className="mt-1 text-xs"
                        />
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={form.processing}>
                            Submit Request
                        </Button>
                    </div>
                </form>
            </ActionDrawer>
        </div>
    );
}
