import { router, useForm } from '@inertiajs/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { LeaveSettingData } from '../types';

const MONTHS = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
];

export function LeaveGeneralSettingsPanel({ leaveSetting }: { leaveSetting: LeaveSettingData }) {
    const form = useForm({ ...leaveSetting });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/settings/leaves', {
            preserveScroll: true,
            onSuccess: () => toast.success('Leave general settings saved.'),
        });
    };

    return (
        <Card className="max-w-2xl p-6">
            <form onSubmit={submit} className="space-y-4">
                <div className="space-y-1.5">
                    <Label>Leaves Count Start From</Label>
                    <Select
                        value={form.data.leaves_start_from}
                        onValueChange={(v) => form.setData('leaves_start_from', v as 'joining_date' | 'year_start')}
                    >
                        <SelectTrigger className="h-9">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="joining_date">Count leaves from date of joining</SelectItem>
                            <SelectItem value="year_start">Count leaves from start of the year</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {form.data.leaves_start_from === 'year_start' && (
                    <div className="space-y-1.5">
                        <Label>Fiscal Leave Year Starts From</Label>
                        <Select
                            value={String(form.data.year_starts_from)}
                            onValueChange={(v) => form.setData('year_starts_from', Number(v))}
                        >
                            <SelectTrigger className="h-9">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {MONTHS.map((m) => (
                                    <SelectItem key={m.value} value={String(m.value)}>
                                        {m.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}

                <div className="space-y-1.5">
                    <Label>Reporting Manager Approval Rule</Label>
                    <Select
                        value={form.data.manager_permission}
                        onValueChange={(v) =>
                            form.setData('manager_permission', v as 'pre-approve' | 'approved' | 'cannot-approve')
                        }
                    >
                        <SelectTrigger className="h-9">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="pre-approve">Reporting Manager can Pre-Approve</SelectItem>
                            <SelectItem value="approved">Reporting Manager can Approve directly</SelectItem>
                            <SelectItem value="cannot-approve">Reporting Manager cannot Approve</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-2">
                    <Button type="submit" disabled={form.processing}>
                        Save Leave General Settings
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            router.post('/settings/leave-quotas/sync', {}, {
                                preserveScroll: true,
                                onSuccess: () => toast.success('Employee leave quotas synced.'),
                                onError: () => toast.error('Failed to sync leave quotas.'),
                            })
                        }
                    >
                        Sync All Employee Quotas
                    </Button>
                </div>
            </form>
        </Card>
    );
}
