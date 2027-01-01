import { useForm } from '@inertiajs/react';
import { LayoutGrid, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { ModuleSettingItem } from '../types';

export function ModuleSettingsPanel({ modules }: { modules: ModuleSettingItem[] }) {
    const form = useForm({
        modules,
    });

    const toggleModule = (index: number, checked: boolean) => {
        const next = [...form.data.modules];
        next[index] = { ...next[index], is_active: checked };
        form.setData('modules', next);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/settings/modules', {
            preserveScroll: true,
            only: ['app', 'moduleSettings', 'flash'],
            onSuccess: () => toast.success('Module visibility settings updated.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update module settings.'),
        });
    };

    return (
        <Card className="p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <LayoutGrid className="h-4 w-4 text-primary" />
                <div>
                    <h3 className="text-sm font-semibold">Module Visibility Settings</h3>
                    <p className="text-xs text-muted-foreground">Enable or disable ERP modules across the workspace.</p>
                </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {form.data.modules.map((m, idx) => (
                        <div key={m.module_name} className="flex items-center justify-between rounded-md border border-border p-3">
                            <div>
                                <p className="text-xs font-medium">{m.display_name}</p>
                                <p className="text-[11px] text-muted-foreground">{m.module_name}</p>
                            </div>
                            <Switch
                                checked={m.is_active}
                                onCheckedChange={(v) => toggleModule(idx, v)}
                            />
                        </div>
                    ))}
                </div>

                <div className="flex justify-end border-t border-border pt-3">
                    <Button type="submit" size="sm" disabled={form.processing}>
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        Save Module Settings
                    </Button>
                </div>
            </form>
        </Card>
    );
}
