import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface RoleRow {
    id: number;
    name: string;
    users_count: number;
    permissions: string[];
    is_protected: boolean;
}

interface Props {
    roles: RoleRow[];
    catalog: Record<string, string[]>;
}

export default function RolesIndex({ roles, catalog }: Props) {
    const [selectedRoleId, setSelectedRoleId] = useState<number>(roles[0]?.id ?? 0);
    const [draftPerms, setDraftPerms] = useState<Record<number, string[]>>(() => {
        const init: Record<number, string[]> = {};
        roles.forEach((r) => {
            init[r.id] = r.permissions;
        });
        return init;
    });
    const [createOpen, setCreateOpen] = useState(false);
    const [deleteRole, setDeleteRole] = useState<RoleRow | null>(null);
    const [saving, setSaving] = useState(false);

    const form = useForm({ name: '' });

    const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];
    const currentPerms = activeRole ? (draftPerms[activeRole.id] ?? activeRole.permissions) : [];

    const togglePerm = (perm: string) => {
        if (!activeRole || activeRole.is_protected) return;
        const next = currentPerms.includes(perm)
            ? currentPerms.filter((p) => p !== perm)
            : [...currentPerms, perm];
        setDraftPerms((prev) => ({ ...prev, [activeRole.id]: next }));
    };

    const savePermissions = () => {
        if (!activeRole) return;
        setSaving(true);
        router.put(
            `/roles-permissions/${activeRole.id}/permissions`,
            { permissions: currentPerms },
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Permissions saved for ${activeRole.name}.`),
                onError: () => toast.error('Failed to update permissions.'),
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <AppLayout>
            <Head title="Roles & Permissions" />

            <PageHeader
                title="Roles & Permissions"
                description="Manage system roles and module-level access control."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'System' },
                    { label: 'Roles & Permissions' },
                ]}
                actions={
                    <Button
                        onClick={() => {
                            form.reset();
                            setCreateOpen(true);
                        }}
                    >
                        <Plus /> New Role
                    </Button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Roles List */}
                <Card className="divide-y divide-border overflow-hidden self-start">
                    <div className="px-4 py-3 bg-muted/40 border-b border-border text-xs font-semibold">
                        Roles ({roles.length})
                    </div>
                    {roles.map((r) => {
                        const isSelected = r.id === activeRole?.id;
                        return (
                            <div
                                key={r.id}
                                className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors cursor-pointer ${
                                    isSelected ? 'bg-primary/8' : 'hover:bg-muted/40'
                                }`}
                                onClick={() => setSelectedRoleId(r.id)}
                            >
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                                        <span className="text-xs font-semibold capitalize truncate">{r.name}</span>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground">
                                        {r.users_count} user{r.users_count === 1 ? '' : 's'} · {(draftPerms[r.id] ?? r.permissions).length} permissions
                                    </span>
                                </div>
                                {!r.is_protected && r.name !== 'employee' && r.name !== 'client' && (
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-destructive"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setDeleteRole(r);
                                        }}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        );
                    })}
                </Card>

                {/* Permission Matrix */}
                <Card className="lg:col-span-2">
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                        <div>
                            <CardTitle className="capitalize">{activeRole?.name ?? 'Select Role'}</CardTitle>
                            <CardDescription>
                                {activeRole?.is_protected
                                    ? 'Protected administrator role retains full system access.'
                                    : 'Toggle module permissions and save changes.'}
                            </CardDescription>
                        </div>
                        {activeRole && !activeRole.is_protected && (
                            <Button size="sm" onClick={savePermissions} disabled={saving}>
                                {saving ? 'Saving...' : 'Save Permissions'}
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent className="divide-y divide-border p-0">
                        {Object.entries(catalog).map(([moduleName, actions]) => (
                            <div
                                key={moduleName}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
                            >
                                <div className="min-w-[140px]">
                                    <span className="text-xs font-semibold capitalize text-foreground">
                                        {moduleName}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    {actions.map((action) => {
                                        const perm = `${moduleName}.${action}`;
                                        const checked = currentPerms.includes(perm);
                                        return (
                                            <label
                                                key={perm}
                                                className={`inline-flex items-center gap-1.5 text-xs ${
                                                    activeRole?.is_protected ? 'opacity-70' : 'cursor-pointer'
                                                }`}
                                            >
                                                <Checkbox
                                                    checked={checked}
                                                    disabled={activeRole?.is_protected}
                                                    onCheckedChange={() => togglePerm(perm)}
                                                />
                                                <span className="capitalize">{action.replace('_', ' ')}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>

            <ActionDrawer
                open={createOpen}
                onOpenChange={setCreateOpen}
                size="sm"
                title="Create Role"
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                        <Button
                            disabled={form.processing}
                            onClick={() => {
                                form.post('/roles-permissions', {
                                    onSuccess: () => {
                                        setCreateOpen(false);
                                        toast.success('Role created.');
                                    },
                                    onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create role.'),
                                });
                            }}
                        >
                            Create Role
                        </Button>
                    </>
                }
            >
                <div className="space-y-1.5">
                    <Label required>Role Name</Label>
                    <Input
                        placeholder="e.g. Site Supervisor"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                    />
                </div>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleteRole)}
                onOpenChange={(o) => !o && setDeleteRole(null)}
                title={`Delete role "${deleteRole?.name ?? ''}"?`}
                description="Roles with assigned users cannot be deleted."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleteRole) return;
                    router.delete(`/roles-permissions/${deleteRole.id}`, {
                        onSuccess: () => toast.success('Role deleted.'),
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete role.'),
                    });
                }}
            />
        </AppLayout>
    );
}
