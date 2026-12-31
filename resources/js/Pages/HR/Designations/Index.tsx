import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface DesignationRow {
    id: number;
    name: string;
    employees_count: number;
}

export default function DesignationsIndex({
    designations,
    filters,
    can,
}: {
    designations: DesignationRow[];
    filters: { search: string };
    can?: { add: boolean; edit: boolean; delete: boolean };
}) {
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<DesignationRow | null>(null);
    const [deleting, setDeleting] = useState<DesignationRow | null>(null);

    const form = useForm({ name: '' });

    const openCreate = () => {
        setEditing(null);
        form.setData('name', '');
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (row: DesignationRow) => {
        setEditing(row);
        form.setData('name', row.name);
        form.clearErrors();
        setDrawerOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/designations/${editing.id}`, {
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Designation updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update designation.'),
            });
        } else {
            form.post('/designations', {
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Designation created.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create designation.'),
            });
        }
    };

    return (
        <AppLayout>
            <Head title="Designations" />
            <PageHeader
                title="Designations"
                description="Manage job titles and role designations across the organization."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Designations' },
                ]}
                actions={
                    (!can || can.add) ? (
                        <Button onClick={openCreate}>
                            <Plus /> Add Designation
                        </Button>
                    ) : undefined
                }
            />

            <div className="space-y-4">
                <form
                    className="relative w-full sm:w-64"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/designations', { search }, { preserveState: true, replace: true });
                    }}
                >
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search designations..."
                        className="pl-8"
                    />
                </form>

                <Card className="overflow-hidden">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Designation</th>
                                <th className="px-4 py-2.5">Employees</th>
                                <th className="px-4 py-2.5 text-right w-24">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {designations.map((d) => (
                                <tr key={d.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 font-medium text-foreground">{d.name}</td>
                                    <td className="px-4 py-2.5">
                                        <Badge variant="secondary">{d.employees_count}</Badge>
                                    </td>
                                    <td className="px-4 py-2.5 text-right space-x-1">
                                        {(!can || can.edit) && (
                                            <Button variant="ghost" size="icon-sm" onClick={() => openEdit(d)}>
                                                <Pencil className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                        {(!can || can.delete) && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() => setDeleting(d)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                size="sm"
                title={editing ? 'Edit Designation' : 'Add Designation'}
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setDrawerOpen(false)}>Cancel</Button>
                        <Button type="submit" form="desig-form" disabled={form.processing}>Save</Button>
                    </>
                }
            >
                <form id="desig-form" onSubmit={submit} className="space-y-3">
                    <div className="space-y-1.5">
                        <Label required>Designation Name</Label>
                        <Input
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder="e.g. Senior Engineer"
                        />
                    </div>
                </form>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete "${deleting?.name ?? ''}"?`}
                description="Designations with assigned employees cannot be removed."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/designations/${deleting.id}`, {
                        onSuccess: () => toast.success('Designation deleted.'),
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete designation.'),
                    });
                }}
            />
        </AppLayout>
    );
}
