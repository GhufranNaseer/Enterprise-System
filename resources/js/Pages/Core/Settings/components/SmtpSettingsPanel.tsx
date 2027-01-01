import { useForm } from '@inertiajs/react';
import { Mail, Save, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import type { SmtpSettingData } from '../types';

export function SmtpSettingsPanel({ smtpSetting }: { smtpSetting: SmtpSettingData }) {
    const form = useForm({
        mail_driver: smtpSetting.mail_driver || 'smtp',
        mail_host: smtpSetting.mail_host || '',
        mail_port: smtpSetting.mail_port || '587',
        mail_username: smtpSetting.mail_username || '',
        mail_password: '',
        mail_from_name: smtpSetting.mail_from_name || 'Badar Expo Solutions',
        mail_from_email: smtpSetting.mail_from_email || 'noreply@badarexpo.com',
        mail_encryption: smtpSetting.mail_encryption || 'tls',
        verified: smtpSetting.verified,
    });

    const testForm = useForm({
        test_email: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/settings/smtp', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('mail_password', '');
                toast.success('SMTP / Email settings saved.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to save SMTP settings.'),
        });
    };

    return (
        <Card className="p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <Mail className="h-4 w-4 text-primary" />
                <div>
                    <h3 className="text-sm font-semibold">SMTP / Email Settings</h3>
                    <p className="text-xs text-muted-foreground">Configure outgoing mail server for Leave, Shift Change, and Notice Board emails.</p>
                </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <Label className="text-xs">Mail Driver *</Label>
                        <Select value={form.data.mail_driver} onValueChange={(v) => form.setData('mail_driver', v as 'smtp' | 'sendmail' | 'log')}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="smtp">SMTP</SelectItem>
                                <SelectItem value="sendmail">Sendmail</SelectItem>
                                <SelectItem value="log">Log (Local Dev)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Encryption *</Label>
                        <Select value={form.data.mail_encryption} onValueChange={(v) => form.setData('mail_encryption', v as 'tls' | 'ssl' | 'none')}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="tls">TLS</SelectItem>
                                <SelectItem value="ssl">SSL</SelectItem>
                                <SelectItem value="none">None</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Mail Host</Label>
                        <Input value={form.data.mail_host} onChange={(e) => form.setData('mail_host', e.target.value)} placeholder="smtp.gmail.com" className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Mail Port *</Label>
                        <Input value={form.data.mail_port} onChange={(e) => form.setData('mail_port', e.target.value)} placeholder="587" className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Mail Username</Label>
                        <Input value={form.data.mail_username} onChange={(e) => form.setData('mail_username', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Mail Password</Label>
                        <Input type="password" value={form.data.mail_password} onChange={(e) => form.setData('mail_password', e.target.value)} placeholder="Leave blank to keep existing" className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">From Name *</Label>
                        <Input value={form.data.mail_from_name} onChange={(e) => form.setData('mail_from_name', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">From Email *</Label>
                        <Input type="email" value={form.data.mail_from_email} onChange={(e) => form.setData('mail_from_email', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-border p-3">
                    <div>
                        <p className="text-xs font-medium">Enable Live Email Dispatch</p>
                        <p className="text-[11px] text-muted-foreground">When enabled, system notifications will also send emails using these SMTP credentials.</p>
                    </div>
                    <Switch checked={form.data.verified} onCheckedChange={(v) => form.setData('verified', v)} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                        <Input
                            type="email"
                            value={testForm.data.test_email}
                            onChange={(e) => testForm.setData('test_email', e.target.value)}
                            placeholder="test@badarexpo.com"
                            className="h-8 w-52 text-xs"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={testForm.processing || !testForm.data.test_email}
                            onClick={() =>
                                testForm.post('/settings/smtp/test', {
                                    preserveScroll: true,
                                    onSuccess: () => toast.success('Test email sent!'),
                                    onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to send test email.'),
                                })
                            }
                        >
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            Send Test Email
                        </Button>
                    </div>
                    <Button type="submit" size="sm" disabled={form.processing}>
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        Save SMTP Settings
                    </Button>
                </div>
            </form>
        </Card>
    );
}
