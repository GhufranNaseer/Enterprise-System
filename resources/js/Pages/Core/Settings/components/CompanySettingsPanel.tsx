import { useForm } from '@inertiajs/react';
import { Building2, Save } from 'lucide-react';
import { toast } from 'sonner';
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
import type { CompanySettingData } from '../types';

export function CompanySettingsPanel({ companySetting }: { companySetting: CompanySettingData }) {
    const form = useForm({
        company_name: companySetting.company_name || 'Badar Expo Solutions',
        company_email: companySetting.company_email || '',
        company_phone: companySetting.company_phone || '',
        website: companySetting.website || '',
        timezone: companySetting.timezone || 'Asia/Karachi',
        date_format: companySetting.date_format || 'd-m-Y',
        time_format: companySetting.time_format || 'h:i a',
        currency_code: companySetting.currency_code || 'PKR',
        currency_symbol: companySetting.currency_symbol || 'Rs.',
        logo: null as File | null,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/settings/company', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => toast.success('Company & App settings saved.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to save company settings.'),
        });
    };

    return (
        <Card className="p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <Building2 className="h-4 w-4 text-primary" />
                <div>
                    <h3 className="text-sm font-semibold">Company & App Configuration</h3>
                    <p className="text-xs text-muted-foreground">Organization identity, timezone, date/time formatting, and currency.</p>
                </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <Label className="text-xs">Company Name *</Label>
                        <Input value={form.data.company_name} onChange={(e) => form.setData('company_name', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Company Email</Label>
                        <Input type="email" value={form.data.company_email} onChange={(e) => form.setData('company_email', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Company Phone</Label>
                        <Input value={form.data.company_phone} onChange={(e) => form.setData('company_phone', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Website</Label>
                        <Input value={form.data.website} onChange={(e) => form.setData('website', e.target.value)} placeholder="https://..." className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Default Timezone *</Label>
                        <div className="mt-1">
                            <Combobox
                                value={form.data.timezone}
                                onValueChange={(v) => form.setData('timezone', v || 'Asia/Karachi')}
                                options={[
                                    { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT, UTC+5)' },
                                    { value: 'UTC', label: 'UTC' },
                                    { value: 'Asia/Dubai', label: 'Asia/Dubai (GST, UTC+4)' },
                                    { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
                                    { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
                                ]}
                                placeholder="Select timezone..."
                                searchPlaceholder="Search timezone..."
                            />
                        </div>
                    </div>
                    <div>
                        <Label className="text-xs">Date Format *</Label>
                        <Select value={form.data.date_format} onValueChange={(v) => form.setData('date_format', v)}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="d-m-Y">d-m-Y (01-01-2027)</SelectItem>
                                <SelectItem value="d M Y">d M Y (01 Jan 2027)</SelectItem>
                                <SelectItem value="Y-m-d">Y-m-d (2027-01-01)</SelectItem>
                                <SelectItem value="m/d/Y">m/d/Y (01/01/2027)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Time Format *</Label>
                        <Select value={form.data.time_format} onValueChange={(v) => form.setData('time_format', v)}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="h:i a">12-Hour (AM / PM)</SelectItem>
                                <SelectItem value="H:i">24-Hour (18:30)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label className="text-xs">Currency Code *</Label>
                            <Input value={form.data.currency_code} onChange={(e) => form.setData('currency_code', e.target.value)} className="mt-1 h-9 text-xs" />
                        </div>
                        <div>
                            <Label className="text-xs">Symbol *</Label>
                            <Input value={form.data.currency_symbol} onChange={(e) => form.setData('currency_symbol', e.target.value)} className="mt-1 h-9 text-xs" />
                        </div>
                    </div>
                    <div className="sm:col-span-2">
                        <Label className="text-xs">Company Logo</Label>
                        <div className="mt-1 flex items-center gap-3">
                            {companySetting.logo && (
                                <img
                                    src={`/storage/${companySetting.logo}`}
                                    alt="Company Logo"
                                    className="h-10 w-10 rounded border border-border object-contain bg-card p-1"
                                />
                            )}
                            <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) => form.setData('logo', e.target.files?.[0] ?? null)}
                                className="h-9 text-xs"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-border pt-3">
                    <Button type="submit" size="sm" disabled={form.processing}>
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        Save Company Settings
                    </Button>
                </div>
            </form>
        </Card>
    );
}
