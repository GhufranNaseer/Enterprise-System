import { router } from '@inertiajs/react';
import { LayoutGrid } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ModuleSettingItem } from '../types';

export function ModuleSettingsPanel({
    modules,
}: {
    modules: Record<'admin' | 'employee' | 'client', ModuleSettingItem[]>;
}) {
    const [roleTab, setRoleTab] = useState<'admin' | 'employee' | 'client'>('admin');
    const [localModules, setLocalModules] = useState(modules);

    const handleToggle = (type: 'admin' | 'employee' | 'client', index: number, checked: boolean) => {
        const currentList = localModules[type] ?? [];
        const target = currentList[index];
        if (!target) return;

        // Optimistic UI update
        setLocalModules((prev) => ({
            ...prev,
            [type]: prev[type].map((m, i) => (i === index ? { ...m, is_active: checked } : m)),
        }));

        router.post(
            '/settings/modules/toggle',
            {
                module_name: target.module_name,
                display_name: target.display_name,
                type,
                is_active: checked,
            },
            {
                preserveScroll: true,
                only: ['app', 'moduleSettings', 'flash'],
                onSuccess: () => {
                    toast.success(`${target.display_name} ${checked ? 'enabled' : 'disabled'} for ${type}.`);
                },
                onError: () => {
                    // Revert on error
                    setLocalModules((prev) => ({
                        ...prev,
                        [type]: prev[type].map((m, i) => (i === index ? { ...m, is_active: !checked } : m)),
                    }));
                    toast.error('Failed to update module setting.');
                },
            },
        );
    };

    return (
        <Card className="p-5">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <LayoutGrid className="h-4 w-4 text-primary" />
                <div>
                    <h3 className="text-sm font-semibold">Module Visibility Settings (Real-Time)</h3>
                    <p className="text-xs text-muted-foreground">
                        Toggle modules per role (Admin, Employee, Client). Changes apply immediately in real-time.
                    </p>
                </div>
            </div>

            <Tabs value={roleTab} onValueChange={(v) => setRoleTab(v as 'admin' | 'employee' | 'client')} className="space-y-4">
                <TabsList className="w-fit">
                    <TabsTrigger value="admin">Admin</TabsTrigger>
                    <TabsTrigger value="employee">Employee</TabsTrigger>
                    <TabsTrigger value="client">Client</TabsTrigger>
                </TabsList>

                {(['admin', 'employee', 'client'] as const).map((roleType) => (
                    <TabsContent key={roleType} value={roleType}>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {(localModules[roleType] ?? []).map((m, idx) => (
                                <div key={`${roleType}-${m.module_name}`} className="flex items-center justify-between rounded-md border border-border p-3">
                                    <div>
                                        <p className="text-xs font-medium">{m.display_name}</p>
                                        <p className="text-[11px] text-muted-foreground">{m.module_name}</p>
                                    </div>
                                    <Switch
                                        checked={m.is_active}
                                        onCheckedChange={(v) => handleToggle(roleType, idx, v)}
                                    />
                                </div>
                            ))}
                        </div>
                    </TabsContent>
                ))}
            </Tabs>
        </Card>
    );
}
