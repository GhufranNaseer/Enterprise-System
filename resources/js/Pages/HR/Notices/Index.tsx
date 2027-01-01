import { Head, router, useForm } from '@inertiajs/react';
import { Bell, CheckCircle2, Eye, Megaphone, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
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
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/Layouts/AppLayout';
import type { NoticeItem, NoticesPageProps } from './types';

export default function NoticesIndex({ notices, departments, filters, can }: NoticesPageProps) {
    const [search, setSearch] = useState(filters.search);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<NoticeItem | null>(null);
    const [deleting, setDeleting] = useState<NoticeItem | null>(null);
    const [readByNotice, setReadByNotice] = useState<NoticeItem | null>(null);

    const form = useForm({
        heading: '',
        description: '',
        to: 'employee',
        department_id: 'all',
    });

    const applyFilter = (overrides: Record<string, string>) => {
        router.get('/notices', { search, department_id: filters.department_id, ...overrides }, { preserveState: true, replace: true, only: ['notices', 'filters'] });
    };

    const openCreate = () => {
        setEditing(null);
        form.setData({ heading: '', description: '', to: 'employee', department_id: 'all' });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (n: NoticeItem) => {
        setEditing(n);
        form.setData({
            heading: n.heading,
            description: n.description,
            to: n.to,
            department_id: n.department_id ? String(n.department_id) : 'all',
        });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const payload = {
            ...form.data,
            department_id: form.data.department_id === 'all' ? null : Number(form.data.department_id),
        };
        if (editing) {
            router.put(`/notices/${editing.id}`, payload, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Notice updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update notice.'),
            });
        } else {
            router.post('/notices', payload, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Notice published.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to publish notice.'),
            });
        }
    };

    return (
        <AppLayout>
            <Head title="Notice Board" />

            <PageHeader
                title="Notice Board"
                description={`Company & HR announcements (${notices.length} notices). Target specific departments or broadcast to all employees.`}
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Notice Board' },
                ]}
                actions={
                    can.add && (
                        <Button size="sm" onClick={openCreate}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                            Add Notice
                        </Button>
                    )
                }
            />

            <div className="space-y-4">
                <Card className="p-3.5">
                    <div className="flex flex-wrap items-center gap-3">
                        <form
                            className="relative w-64"
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ search });
                            }}
                        >
                            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search notices..."
                                className="h-8 pl-8 text-xs"
                            />
                        </form>

                        <Select value={filters.department_id} onValueChange={(v) => applyFilter({ department_id: v })}>
                            <SelectTrigger className="h-8 w-48 text-xs">
                                <SelectValue placeholder="All Departments" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {departments.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {notices.length === 0 ? (
                    <Card className="p-10 text-center text-xs text-muted-foreground">
                        <Megaphone className="mx-auto mb-2 h-6 w-6 opacity-50" />
                        No notices published yet.
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {notices.map((n) => (
                            <Card key={n.id} className={`p-4 ${!n.is_read ? 'border-primary/40 bg-primary/5' : ''}`}>
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Bell className="h-3.5 w-3.5 text-primary" />
                                            <h3 className="text-sm font-semibold">{n.heading}</h3>
                                            <Badge variant="outline" className="text-[10px]">
                                                {n.department_name}
                                            </Badge>
                                            {!n.is_read && (
                                                <Badge variant="default" className="text-[10px]">
                                                    Unread
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="whitespace-pre-line text-xs text-muted-foreground">
                                            {n.description || 'No additional details.'}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                                            <span>By {n.author_name}</span>
                                            <span>•</span>
                                            <span>{n.created_at_label}</span>
                                            <span>•</span>
                                            <button
                                                type="button"
                                                onClick={() => setReadByNotice(n)}
                                                className="inline-flex items-center gap-1 underline-offset-2 hover:text-foreground hover:underline"
                                            >
                                                <Eye className="h-3 w-3" /> {n.views_count} read
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {!n.is_read && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-7 px-2.5 text-[11px]"
                                                onClick={() =>
                                                    router.post(`/notices/${n.id}/read`, {}, {
                                                        preserveScroll: true,
                                                        onSuccess: () => toast.success('Marked as read.'),
                                                    })
                                                }
                                            >
                                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                                Mark Read
                                            </Button>
                                        )}
                                        {n.can_edit && (
                                            <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(n)}>
                                                <Pencil className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                        {n.can_delete && (
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 text-destructive"
                                                onClick={() => setDeleting(n)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                title={editing ? 'Edit Notice' : 'Publish Notice'}
                description="Create an HR or company-wide announcement."
            >
                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <Label className="text-xs">Heading *</Label>
                        <Input
                            value={form.data.heading}
                            onChange={(e) => form.setData('heading', e.target.value)}
                            placeholder="e.g. Eid Holidays Schedule"
                            className="mt-1 h-9 text-xs"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Target Department</Label>
                        <Select value={form.data.department_id} onValueChange={(v) => form.setData('department_id', v)}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {departments.map((d) => (
                                    <SelectItem key={d.id} value={String(d.id)}>
                                        {d.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-xs">Details</Label>
                        <Textarea
                            rows={5}
                            value={form.data.description}
                            onChange={(e) => form.setData('description', e.target.value)}
                            placeholder="Write announcement details..."
                            className="mt-1 text-xs"
                        />
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={form.processing}>
                            {editing ? 'Update Notice' : 'Publish Notice'}
                        </Button>
                    </div>
                </form>
            </ActionDrawer>

            <ActionDrawer
                open={Boolean(readByNotice)}
                onOpenChange={(o) => !o && setReadByNotice(null)}
                title={`Read By (${readByNotice?.views_count ?? 0})`}
                description={readByNotice?.heading ?? ''}
            >
                <div className="space-y-2">
                    {!readByNotice?.read_by?.length ? (
                        <p className="py-6 text-center text-xs text-muted-foreground">No employees have marked this notice as read yet.</p>
                    ) : (
                        readByNotice.read_by.map((u) => (
                            <div key={u.user_id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                                <span className="font-medium">{u.name}</span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">{u.read_at_label}</span>
                            </div>
                        ))
                    )}
                </div>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete "${deleting?.heading ?? ''}"?`}
                description="This announcement will be permanently removed."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/notices/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.info('Notice deleted.');
                            setDeleting(null);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
