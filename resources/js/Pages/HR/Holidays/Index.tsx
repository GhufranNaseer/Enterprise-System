import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';

interface HolidayRow {
    id: number;
    date: string;
    date_label: string;
    day: string;
    occasion: string;
    holiday_type: string;
}

export default function HolidaysIndex({
    holidays,
    can,
}: {
    holidays: HolidayRow[];
    can?: { add: boolean; delete: boolean };
}) {
    const [open, setOpen] = useState(false);
    const form = useForm({ date: '', occasion: '', holiday_type: 'General' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/holidays', {
            onSuccess: () => {
                setOpen(false);
                form.reset();
                toast.success('Holiday added.');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Holidays" />

            <PageHeader
                title="Holidays"
                description={`Company holiday calendar (${holidays.length} entries). Leave applications automatically skip holidays.`}
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Holidays' },
                ]}
                actions={
                    (!can || can.add) ? (
                        <Button onClick={() => setOpen(true)}>
                            <Plus /> Add Holiday
                        </Button>
                    ) : undefined
                }
            />

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Date</th>
                                <th className="px-4 py-2.5">Day</th>
                                <th className="px-4 py-2.5">Occasion</th>
                                <th className="px-4 py-2.5">Type</th>
                                <th className="px-4 py-2.5 text-right w-14">Remove</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {holidays.map((h) => (
                                <tr key={h.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 font-mono text-[11px]">{h.date_label}</td>
                                    <td className="px-4 py-2.5 text-muted-foreground">{h.day}</td>
                                    <td className="px-4 py-2.5 font-medium text-foreground">{h.occasion}</td>
                                    <td className="px-4 py-2.5"><Badge variant="outline">{h.holiday_type}</Badge></td>
                                    <td className="px-4 py-2.5 text-right">
                                        {(!can || can.delete) && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() => router.delete(`/holidays/${h.id}`, { onSuccess: () => toast.info('Holiday removed.') })}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ActionDrawer
                open={open}
                onOpenChange={setOpen}
                title="Add Holiday"
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button type="submit" form="holiday-form" disabled={form.processing}>Save Holiday</Button>
                    </>
                }
            >
                <form id="holiday-form" onSubmit={submit} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Date</Label>
                        <DatePicker
                            value={form.data.date}
                            invalid={Boolean(form.errors.date)}
                            onStringChange={(ymd) => form.setData('date', ymd)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Occasion</Label>
                        <Input value={form.data.occasion} onChange={(e) => form.setData('occasion', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Type</Label>
                        <Input value={form.data.holiday_type} onChange={(e) => form.setData('holiday_type', e.target.value)} />
                    </div>
                </form>
            </ActionDrawer>
        </AppLayout>
    );
}
