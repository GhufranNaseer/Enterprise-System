import { useForm } from '@inertiajs/react';
import { Bell, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { NotificationEventSetting } from '../types';

export function NotificationSettingsPanel({ events }: { events: NotificationEventSetting[] }) {
    const form = useForm({
        events,
    });

    const toggleChannel = (idx: number, field: 'send_email' | 'send_push', value: boolean) => {
        const next = [...form.data.events];
        next[idx] = { ...next[idx], [field]: value };
        form.setData('events', next);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/settings/notifications', {
            preserveScroll: true,
            onSuccess: () => toast.success('Notification preferences saved.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to save notification settings.'),
        });
    };

    return (
        <Card className="p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <Bell className="h-4 w-4 text-primary" />
                <div>
                    <h3 className="text-sm font-semibold">Notification Channel Settings</h3>
                    <p className="text-xs text-muted-foreground">Control Email and In-App Bell notifications for HR & System events.</p>
                </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div className="overflow-x-auto rounded-md border border-border">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Event</th>
                                <th className="px-4 py-2.5 text-center">In-App Bell</th>
                                <th className="px-4 py-2.5 text-center">Email</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {form.data.events.map((ev, idx) => (
                                <tr key={ev.slug}>
                                    <td className="px-4 py-3 font-medium">{ev.setting_name}</td>
                                    <td className="px-4 py-3 text-center">
                                        <Switch checked={ev.send_push} onCheckedChange={(v) => toggleChannel(idx, 'send_push', v)} />
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <Switch checked={ev.send_email} onCheckedChange={(v) => toggleChannel(idx, 'send_email', v)} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="flex justify-end border-t border-border pt-3">
                    <Button type="submit" size="sm" disabled={form.processing}>
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        Save Notification Settings
                    </Button>
                </div>
            </form>
        </Card>
    );
}
