import { useEffect, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { KeyRound, Plus, RotateCcw, Search, ShieldAlert, ShieldCheck, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import {
    PermissionMatrixTable,
    type PermissionModuleRow,
    type PermissionSlotItem,
    type ScopeValue,
} from '@/components/erp/PermissionMatrixTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

interface RoleRow {
    id: number;
    name: string;
    display_name: string;
    users_count: number;
    total_assigned_users: number;
    permissions: string[];
    scopes: Record<string, ScopeValue>;
    is_protected: boolean;
    is_system: boolean;
}

interface Props {
    roles: RoleRow[];
    modules: PermissionModuleRow[];
    customUsers?: { id: number; name: string; email: string; employee_id: number | null }[];
}

export default function RolesIndex({ roles, modules, customUsers = [] }: Props) {
    // Default to 'employee' role first (just like Badarexpo Roles & Permissions), else first role
    const defaultRole = roles.find((r) => r.name === 'employee') ?? roles[0];
    const [selectedRoleId, setSelectedRoleId] = useState<number>(defaultRole?.id ?? 0);
    const [permSearch, setPermSearch] = useState('');
    const [draftScopes, setDraftScopes] = useState<Record<number, Record<string, ScopeValue>>>(() => {
        const init: Record<number, Record<string, ScopeValue>> = {};
        roles.forEach((r) => {
            init[r.id] = { ...r.scopes };
        });
        return init;
    });

    useEffect(() => {
        const next: Record<number, Record<string, ScopeValue>> = {};
        roles.forEach((r) => {
            next[r.id] = { ...r.scopes };
        });
        setDraftScopes(next);
    }, [roles]);

    const [createOpen, setCreateOpen] = useState(false);
    const [deleteRole, setDeleteRole] = useState<RoleRow | null>(null);
    const [savingPermId, setSavingPermId] = useState<number | null>(null);
    const [syncingMembers, setSyncingMembers] = useState(false);

    const form = useForm({
        name: '',
        display_name: '',
        import_from_role_id: 'none',
    });

    const activeRole = roles.find((r) => r.id === selectedRoleId) ?? defaultRole;
    const currentScopes = activeRole ? (draftScopes[activeRole.id] ?? activeRole.scopes) : {};

    const handleScopeChange = (perm: PermissionSlotItem, newScope: ScopeValue) => {
        if (!activeRole || activeRole.is_protected) return;

        // Optimistic UI update
        setDraftScopes((prev) => ({
            ...prev,
            [activeRole.id]: {
                ...(prev[activeRole.id] ?? activeRole.scopes),
                [perm.name]: newScope,
            },
        }));

        setSavingPermId(perm.id);
        router.put(
            `/roles-permissions/${activeRole.id}/permissions`,
            {
                permission_id: perm.id,
                scope: newScope,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    toast.success(`${perm.display_name} set to ${newScope.toUpperCase()} for ${activeRole.display_name}.`);
                },
                onError: () => {
                    toast.error('Failed to update role permission.');
                },
                onFinish: () => setSavingPermId(null),
            },
        );
    };

    const handleSyncRoleToMembers = () => {
        if (!activeRole || activeRole.is_protected) return;
        setSyncingMembers(true);
        router.post(
            `/roles-permissions/${activeRole.id}/reset`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success(`Role defaults synced to non-customised ${activeRole.display_name} members.`),
                onFinish: () => setSyncingMembers(false),
            },
        );
    };

    const submitCreateRole = () => {
        form.transform((d) => ({
            name: d.name,
            display_name: d.display_name || d.name,
            import_from_role_id: d.import_from_role_id === 'none' ? null : Number(d.import_from_role_id),
        }));
        form.post('/roles-permissions', {
            preserveScroll: true,
            onSuccess: () => {
                setCreateOpen(false);
                form.reset();
                toast.success('Role created.');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Roles & Permissions" />

            <PageHeader
                title="Roles & Permissions"
                description="Manage all ERP roles, module-level CRUD scopes (All, Added, Owned, Added & Owned, None), and granular More sub-permissions."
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
                        <Plus /> Manage / Add Role
                    </Button>
                }
            />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* Roles Sidebar */}
                <Card className="xl:col-span-3 divide-y divide-border overflow-hidden self-start">
                    <div className="px-4 py-3 bg-muted/40 border-b border-border flex items-center justify-between">
                        <span className="text-xs font-semibold">System Roles ({roles.length})</span>
                    </div>
                    {roles.map((r) => {
                        const isSelected = r.id === activeRole?.id;
                        const activeCount = Object.values(draftScopes[r.id] ?? r.scopes).filter((s) => s !== 'none').length;
                        return (
                            <div
                                key={r.id}
                                className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors cursor-pointer ${
                                    isSelected ? 'bg-primary/10 border-l-2 border-l-primary' : 'hover:bg-muted/40'
                                }`}
                                onClick={() => setSelectedRoleId(r.id)}
                            >
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <ShieldCheck
                                            className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}
                                        />
                                        <span className="text-xs font-semibold truncate">{r.display_name}</span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="h-3 w-3" />
                                            {r.users_count} Member{r.users_count === 1 ? '' : 's'}
                                        </span>
                                        <span>·</span>
                                        <span>{activeCount} active</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    {r.is_protected && (
                                        <Badge variant="outline" className="text-[10px]">
                                            Locked
                                        </Badge>
                                    )}
                                    {!r.is_system && !r.is_protected && r.users_count === 0 && (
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
                            </div>
                        );
                    })}
                    {customUsers.length > 0 && (
                        <div className="pt-3 border-t border-border space-y-2">
                            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1">
                                Custom User Overrides ({customUsers.length})
                            </div>
                            <div className="max-h-48 overflow-y-auto space-y-1">
                                {customUsers.map((cu) => (
                                    <div key={cu.id} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs">
                                        <div className="min-w-0">
                                            <div className="font-medium truncate">{cu.name}</div>
                                            <div className="text-[10px] text-muted-foreground truncate">{cu.email}</div>
                                        </div>
                                        {cu.employee_id && (
                                            <Link href={`/employees/${cu.employee_id}?tab=permissions`} className="text-primary hover:underline shrink-0 ml-2">
                                                Edit
                                            </Link>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>

                {/* Scoped Permission Matrix */}
                <Card className="xl:col-span-9">
                    <CardHeader className="flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0 border-b border-border pb-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <KeyRound className="h-4 w-4 text-primary" />
                                <CardTitle>{activeRole?.display_name ?? 'Select Role'}</CardTitle>
                                {activeRole && (
                                    <Badge variant="secondary">
                                        {activeRole.users_count} Member{activeRole.users_count === 1 ? '' : 's'}
                                    </Badge>
                                )}
                            </div>
                            <CardDescription className="mt-1">
                                {activeRole?.is_protected
                                    ? 'App Administrator role has unrestricted All access across every module and cannot be modified.'
                                    : 'Changes save automatically and propagate to members who do not have customised overrides.'}
                            </CardDescription>
                        </div>
                        {activeRole && !activeRole.is_protected && (
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={syncingMembers}
                                onClick={handleSyncRoleToMembers}
                            >
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                {syncingMembers ? 'Syncing...' : 'Sync Role to Members'}
                            </Button>
                        )}
                    </CardHeader>

                    <CardContent className="pt-4">
                        {activeRole?.is_protected && (
                            <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                <span>Admin permissions cannot be changed. Assign another role to restrict access.</span>
                            </div>
                        )}

                        <div className="mb-4 relative max-w-sm">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                value={permSearch}
                                onChange={(e) => setPermSearch(e.target.value)}
                                placeholder="Search module or permission..."
                                className="h-8 pl-8 text-xs"
                            />
                        </div>

                        <PermissionMatrixTable
                            modules={
                                permSearch.trim()
                                    ? modules
                                          .map((m) => ({
                                              ...m,
                                              permissions: m.permissions.filter(
                                                  (p) =>
                                                      m.label.toLowerCase().includes(permSearch.toLowerCase()) ||
                                                      p.label.toLowerCase().includes(permSearch.toLowerCase()) ||
                                                      p.name.toLowerCase().includes(permSearch.toLowerCase()),
                                              ),
                                          }))
                                          .filter((m) => m.permissions.length > 0)
                                    : modules
                            }
                            scopesMap={currentScopes}
                            disabled={Boolean(activeRole?.is_protected)}
                            savingPermId={savingPermId}
                            onChangeScope={handleScopeChange}
                        />
                    </CardContent>
                </Card>
            </div>

            <ActionDrawer
                open={createOpen}
                onOpenChange={setCreateOpen}
                size="sm"
                title="Create New Role"
                description="Define a role and optionally copy default permissions from an existing role."
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                            Cancel
                        </Button>
                        <Button disabled={form.processing} onClick={submitCreateRole}>
                            {form.processing ? 'Creating...' : 'Create Role'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <Label required>Role Name</Label>
                        <Input
                            placeholder="e.g. Department Lead"
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                        />
                        {form.errors.name && <p className="text-[11px] text-destructive">{form.errors.name}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <Label>Import Permissions From Role</Label>
                        <Select
                            value={form.data.import_from_role_id}
                            onValueChange={(v) => form.setData('import_from_role_id', v)}
                        >
                            <SelectTrigger className="h-9 text-xs">
                                <SelectValue placeholder="Start with None" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">Start Clean (All None)</SelectItem>
                                {roles.map((r) => (
                                    <SelectItem key={r.id} value={String(r.id)} className="text-xs">
                                        {r.display_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleteRole)}
                onOpenChange={(open) => !open && setDeleteRole(null)}
                title="Delete Role?"
                description={deleteRole ? `Delete role "${deleteRole.display_name}"?` : ''}
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleteRole) return;
                    router.delete(`/roles-permissions/${deleteRole.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success('Role deleted.');
                            setDeleteRole(null);
                        },
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete role.'),
                    });
                }}
            />
        </AppLayout>
    );
}
