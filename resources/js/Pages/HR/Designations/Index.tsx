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

interface DesignationRow {
    id: number;
    name: string;
    parent_id: number | null;
    parent_name: string | null;
    children_count: number;
    employees_count: number;
}

export default function DesignationsIndex({
    designations,
    allDesignations = [],
    filters,
    can,
}: {
    designations: DesignationRow[];
    allDesignations?: Array<{ id: number; name: string; parent_id: number | null }>;
    filters: { search: string };
    can?: { add: boolean; edit: boolean; delete: boolean };
}) {
    const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<DesignationRow | null>(null);
    const [deleting, setDeleting] = useState<DesignationRow | null>(null);

    const form = useForm({
        name: '',
        parent_id: 'none',
    });

    const parentOptions = allDesignations.length > 0 ? allDesignations : designations;

    const openCreate = () => {
        setEditing(null);
        form.setData({ name: '', parent_id: 'none' });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (row: DesignationRow) => {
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
            form.put(`/designations/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Designation updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update designation.'),
            });
        } else {
            form.post('/designations', {
                preserveScroll: true,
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
                description="Manage job titles, reporting hierarchy levels, and role designations across the organization."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Designations' },
                ]}
                actions={
                    !can || can.add ? (
                        <Button size="sm" onClick={openCreate}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Designation
                        </Button>
                    ) : undefined
                }
            />

            <div className="space-y-4">
                <form
                    className="relative w-full sm:w-72"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/designations', { search }, { preserveState: true, replace: true });
                    }}
                >
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search designations..."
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
                    <OrgHierarchyTree items={designations} />
                ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto" role="region" aria-label="Designations Hierarchy" tabIndex={0}>
                        <table className="w-full text-xs">
                            <caption className="sr-only">Company designations and reporting hierarchy</caption>
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                    <th scope="col" className="px-4 py-2.5">Designation</th>
                                    <th scope="col" className="px-4 py-2.5">Parent Designation</th>
                                    <th scope="col" className="px-4 py-2.5">Child Titles</th>
                                    <th scope="col" className="px-4 py-2.5">Employees</th>
                                    <th scope="col" className="px-4 py-2.5 text-right w-24">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {designations.map((d) => (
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
                                            {d.children_count > 0 ? `${d.children_count} child` : '—'}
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
                title={editing ? 'Edit Designation' : 'Add Designation'}
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="desig-form" disabled={form.processing}>
                            Save
                        </Button>
                    </>
                }
            >
                <form id="desig-form" onSubmit={submit} className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Designation Name</Label>
                        <Input
                            required
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder="e.g. Senior Software Engineer"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Parent Designation</Label>
                        <Select value={form.data.parent_id} onValueChange={(v) => form.setData('parent_id', v)}>
                            <SelectTrigger>
                                <SelectValue placeholder="None (Top-Level)" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">None (Top-Level Designation)</SelectItem>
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
                description="Designations with assigned employees cannot be removed."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/designations/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success('Designation deleted.');
                            setDeleting(null);
                        },
                        onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Cannot delete designation.'),
                    });
                }}
            />
        </AppLayout>
    );
}
