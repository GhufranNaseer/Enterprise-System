import { Head, router, useForm } from '@inertiajs/react';
import { GitBranch, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { OrgHierarchyTree } from '@/components/erp/OrgHierarchyTree';
import { PageHeader } from '@/components/erp/PageHeader';
import { Badge } from '@/components/ui/badge';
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
import { AppLayout } from '@/Layouts/AppLayout';

interface DepartmentRow {
    id: number;
    name: string;
    parent_id: number | null;
    parent_name: string | null;
    children_count: number;
    employees_count: number;
}

export default function DepartmentsIndex({
    departments,
    allDepartments = [],
    filters,
    can,
}: {
    departments: DepartmentRow[];
    allDepartments?: Array<{ id: number; name: string; parent_id: number | null }>;
    filters: { search: string };
    can?: { add: boolean; edit: boolean; delete: boolean };
}) {
    const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<DepartmentRow | null>(null);
    const [deleting, setDeleting] = useState<DepartmentRow | null>(null);

    const form = useForm({
        name: '',
        parent_id: 'none',
    });

    const parentOptions = allDepartments.length > 0 ? allDepartments : departments;

    const openCreate = () => {
        setEditing(null);
        form.setData({ name: '', parent_id: 'none' });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (row: DepartmentRow) => {
        setEditing(row);
        form.setData({
            name: row.name,
            parent_id: row.parent_id ? String(row.parent_id) : 'none',
        });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            name: d.name,
            parent_id: d.parent_id === 'none' ? null : Number(d.parent_id),
        }));

        if (editing) {
            form.put(`/departments/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Department updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update department.'),
            });
        } else {
            form.post('/departments', {
                preserveScroll: true,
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
                description="Organize company teams, parent-child department hierarchy, and headcount assignments."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Departments' },
                ]}
                actions={
                    !can || can.add ? (
                        <Button size="sm" onClick={openCreate}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Department
                        </Button>
                    ) : undefined
                }
            />

            <div className="space-y-4">
                <form
                    className="relative w-full sm:w-72"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/departments', { search }, { preserveState: true, replace: true });
                    }}
                >
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search departments..."
                        className="pl-8"
                    />
                </form>

                <div className="mb-3 flex items-center justify-end gap-1">
                    <Button type="button" size="sm" variant={viewMode === 'table' ? 'secondary' : 'ghost'} className="h-7 px-2.5 text-xs" onClick={() => setViewMode('table')}>
                        Table
                    </Button>
                    <Button type="button" size="sm" variant={viewMode === 'tree' ? 'secondary' : 'ghost'} className="h-7 px-2.5 text-xs" onClick={() => setViewMode('tree')}>
                        Org Chart
                    </Button>
                </div>

                {viewMode === 'tree' ? (
                    <OrgHierarchyTree items={departments} />
                ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto" role="region" aria-label="Departments Hierarchy" tabIndex={0}>
                        <table className="w-full text-xs">
                            <caption className="sr-only">Company departments and hierarchy</caption>
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th scope="col" className="px-4 py-2.5">Department</th>
                                    <th scope="col" className="px-4 py-2.5">Parent Department</th>
                                    <th scope="col" className="px-4 py-2.5">Sub-Teams</th>
                                    <th scope="col" className="px-4 py-2.5">Employees</th>
                                    <th scope="col" className="px-4 py-2.5 text-right w-24">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {departments.map((d) => (
                                    <tr key={d.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5 font-medium text-foreground">
                                            <div className="flex items-center gap-2">
                                                {d.parent_name && <GitBranch className="h-3.5 w-3.5 text-primary shrink-0" />}
                                                <span>{d.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            {d.parent_name ? (
                                                <Badge variant="outline" className="font-normal">
                                                    {d.parent_name} → {d.name}
                                                </Badge>
                                            ) : (
                                                <span className="text-muted-foreground">Top-Level</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                                            {d.children_count > 0 ? `${d.children_count} sub-dept` : '—'}
                                        </td>
                                        <td className="px-4 py-2.5 tabular-nums">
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
                    </div>
                </Card>
                )}
            </div>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                size="sm"
                title={editing ? 'Edit Department' : 'Add Department'}
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="dept-form" disabled={form.processing}>
                            Save
                        </Button>
                    </>
                }
            >
                <form id="dept-form" onSubmit={submit} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Department Name</Label>
                        <Input
                            required
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder="e.g. Creative"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Parent Department</Label>
                        <Select value={form.data.parent_id} onValueChange={(v) => form.setData('parent_id', v)}>
                            <SelectTrigger>
                                <SelectValue placeholder="None (Top-Level)" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">None (Top-Level Department)</SelectItem>
                                {parentOptions
                                    .filter((p) => !editing || p.id !== editing.id)
                                    .map((p) => (
                                        <SelectItem key={p.id} value={String(p.id)}>
                                            {p.name}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>
                    </div>
                </form>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete "${deleting?.name ?? ''}"?`}
                description="Departments with assigned employees cannot be removed. Child departments will move up one level."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/departments/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success('Department deleted.');
                            setDeleting(null);
                        },
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete department.'),
                    });
                }}
            />
        </AppLayout>
    );
}
