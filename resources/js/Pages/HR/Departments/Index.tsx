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

interface DepartmentRow {
    id: number;
    name: string;
    parent_id: number | null;
    parent_name: string;
    employees_count: number;
}

export default function DepartmentsIndex({
    departments,
    filters,
    can,
}: {
    departments: DepartmentRow[];
    filters: { search: string };
    can?: { add: boolean; edit: boolean; delete: boolean };
}) {
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<DepartmentRow | null>(null);
    const [deleting, setDeleting] = useState<DepartmentRow | null>(null);

    const form = useForm({ name: '' });

    const openCreate = () => {
        setEditing(null);
        form.setData('name', '');
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (row: DepartmentRow) => {
        setEditing(row);
        form.setData('name', row.name);
        form.clearErrors();
        setDrawerOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/departments/${editing.id}`, {
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Department updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update department.'),
            });
        } else {
            form.post('/departments', {
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Department created.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create department.'),
            });
        }
    };

    return (
        <AppLayout>
            <Head title="Departments" />
            <PageHeader
                title="Departments"
                description="Organize company teams and employee department assignments."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Departments' },
                ]}
                actions={
                    (!can || can.add) ? (
                        <Button onClick={openCreate}>
                            <Plus /> Add Department
                        </Button>
                    ) : undefined
                }
            />

            <div className="space-y-4">
                <form
                    className="relative w-full sm:w-64"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/departments', { search }, { preserveState: true, replace: true });
                    }}
                >
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search departments..."
                        className="pl-8"
                    />
                </form>

                <Card className="overflow-hidden">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Department</th>
                                <th className="px-4 py-2.5 hidden sm:table-cell">Parent</th>
                                <th className="px-4 py-2.5">Employees</th>
                                <th className="px-4 py-2.5 text-right w-24">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {departments.map((d) => (
                                <tr key={d.id} className="hover:bg-muted/30">
                                    <td className="px-4 py-2.5 font-medium text-foreground">{d.name}</td>
                                    <td className="px-4 py-2.5 hidden sm:table-cell text-muted-foreground">{d.parent_name}</td>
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
                title={editing ? 'Edit Department' : 'Add Department'}
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setDrawerOpen(false)}>Cancel</Button>
                        <Button type="submit" form="dept-form" disabled={form.processing}>Save</Button>
                    </>
                }
            >
                <form id="dept-form" onSubmit={submit} className="space-y-3">
                    <div className="space-y-1.5">
                        <Label required>Department Name</Label>
                        <Input
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder="e.g. Operations"
                        />
                    </div>
                </form>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete "${deleting?.name ?? ''}"?`}
                description="Departments with assigned employees cannot be removed."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/departments/${deleting.id}`, {
                        onSuccess: () => toast.success('Department deleted.'),
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete department.'),
                    });
                }}
            />
        </AppLayout>
    );
}
