import { Head, router } from '@inertiajs/react';
import { Award, Plus, Search, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { PageHeader } from '@/components/erp/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/Layouts/AppLayout';

interface AppreciationRow {
    id: number;
    award_id: number;
    award_to: number;
    award_date: string;
    summary: string | null;
    award_title: string;
    color_code: string;
    employee_name: string;
    employee_email: string;
}

interface AwardType {
    id: number;
    title: string;
    summary: string | null;
    color_code: string;
}

interface Props {
    appreciations: {
        data: AppreciationRow[];
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    awards: AwardType[];
    kpis: { total: number; awards: number; thisMonth: number };
    filters: { search: string; awardId: string };
    can: { add: boolean; delete: boolean };
    options?: { employees: { id: number; name: string; email: string }[] };
}

export default function AppreciationsIndex({ appreciations, awards, kpis, filters, can, options }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [awardId, setAwardId] = useState(filters.awardId || 'all');
    const [createOpen, setCreateOpen] = useState(false);
    const [awardOpen, setAwardOpen] = useState(false);

    const [form, setForm] = useState({
        award_id: awards[0] ? String(awards[0].id) : '',
        award_to: '',
        award_date: new Date().toISOString().slice(0, 10),
        summary: '',
    });

    const [awardForm, setAwardForm] = useState({
        title: '',
        color_code: '#3b82f6',
        summary: '',
    });

    const applyFilter = (next: Record<string, string | number> = {}) => {
        router.get(
            '/appreciations',
            { search, award_id: awardId, ...next },
            { preserveState: true, preserveScroll: true, only: ['appreciations', 'kpis', 'filters'] },
        );
    };

    return (
        <AppLayout>
            <Head title="Appreciations" />
            <PageHeader
                title="Appreciations & Awards"
                description="Recognize employees with awards and track appreciation history."
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: 'Human Resources' },
                    { label: 'Appreciations' },
                ]}
                actions={
                    <div className="flex items-center gap-2">
                        {can.add && (
                            <Button variant="outline" size="sm" onClick={() => setAwardOpen(true)}>
                                <Trophy className="mr-1.5 h-3.5 w-3.5" /> Award Types ({awards.length})
                            </Button>
                        )}
                        {can.add && (
                            <Button size="sm" onClick={() => setCreateOpen(true)}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" /> Give Appreciation
                            </Button>
                        )}
                    </div>
                }
            />

            <div className="space-y-4">
                <KpiStrip
                    metrics={[
                        { label: 'Total Appreciations', value: String(kpis.total), tone: 'neutral' },
                        { label: 'This Month', value: String(kpis.thisMonth), tone: 'success' },
                        { label: 'Award Types', value: String(kpis.awards), tone: 'info' },
                    ]}
                />

                <div className="flex flex-wrap items-center gap-2">
                    <form
                        className="relative w-full sm:w-64"
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ page: 1 });
                        }}
                    >
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search employee or award..."
                            className="h-9 pl-8 text-xs"
                        />
                    </form>

                    <Select
                        value={awardId}
                        onValueChange={(v) => {
                            setAwardId(v);
                            applyFilter({ award_id: v, page: 1 });
                        }}
                    >
                        <SelectTrigger className="h-9 w-48 text-xs">
                            <SelectValue placeholder="All Awards" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Awards</SelectItem>
                            {awards.map((a) => (
                                <SelectItem key={a.id} value={String(a.id)}>
                                    {a.title}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <Card className="overflow-hidden">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b bg-muted/50 text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2.5 font-semibold">Employee</th>
                                <th className="px-4 py-2.5 font-semibold">Award</th>
                                <th className="px-4 py-2.5 font-semibold">Given On</th>
                                <th className="px-4 py-2.5 font-semibold">Summary</th>
                                {can.delete && <th className="px-4 py-2.5 text-right font-semibold">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {appreciations.data.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                        No appreciations recorded yet.
                                    </td>
                                </tr>
                            ) : (
                                appreciations.data.map((ap) => (
                                    <tr key={ap.id} className="hover:bg-muted/20">
                                        <td className="px-4 py-2.5 font-medium">
                                            <div>{ap.employee_name}</div>
                                            <div className="text-[11px] text-muted-foreground">{ap.employee_email}</div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <Badge variant="outline" style={{ borderColor: ap.color_code, color: ap.color_code }}>
                                                <Award className="mr-1 h-3 w-3" />
                                                {ap.award_title}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-2.5">{ap.award_date}</td>
                                        <td className="px-4 py-2.5 text-muted-foreground">{ap.summary || '—'}</td>
                                        {can.delete && (
                                            <td className="px-4 py-2.5 text-right">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive"
                                                    onClick={() => router.delete(`/appreciations/${ap.id}`, { preserveScroll: true })}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {appreciations.last_page > 1 && (
                        <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs">
                            <span className="text-muted-foreground">
                                Page {appreciations.current_page} of {appreciations.last_page} ({appreciations.total} total)
                            </span>
                            <div className="flex items-center gap-1.5">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    disabled={appreciations.current_page <= 1}
                                    onClick={() => applyFilter({ page: appreciations.current_page - 1 })}
                                >
                                    Previous
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    disabled={appreciations.current_page >= appreciations.last_page}
                                    onClick={() => applyFilter({ page: appreciations.current_page + 1 })}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                </Card>
            </div>

            {/* Give Appreciation Modal */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Give Appreciation</DialogTitle>
                    </DialogHeader>
                    <form
                        className="space-y-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            router.post(
                                '/appreciations',
                                {
                                    ...form,
                                    award_id: Number(form.award_id),
                                    award_to: Number(form.award_to),
                                },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        toast.success('Appreciation awarded.');
                                        setCreateOpen(false);
                                    },
                                    onError: () => toast.error('Failed to give appreciation.'),
                                },
                            );
                        }}
                    >
                        <div className="space-y-1">
                            <Label>Award Type *</Label>
                            <Select value={form.award_id} onValueChange={(v) => setForm({ ...form, award_id: v })}>
                                <SelectTrigger><SelectValue placeholder="Select award..." /></SelectTrigger>
                                <SelectContent>
                                    {awards.map((a) => (
                                        <SelectItem key={a.id} value={String(a.id)}>{a.title}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1">
                            <Label>Employee *</Label>
                            <Combobox
                                value={form.award_to}
                                onValueChange={(v) => setForm({ ...form, award_to: v })}
                                options={(options?.employees ?? []).map((emp) => ({
                                    value: String(emp.id),
                                    label: emp.name,
                                    sublabel: emp.email,
                                }))}
                                placeholder="Select employee..."
                                searchPlaceholder="Search employee..."
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Award Date *</Label>
                            <Input type="date" required value={form.award_date} onChange={(e) => setForm({ ...form, award_date: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                            <Label>Summary</Label>
                            <Textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Reason for appreciation..." />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                            <Button type="submit">Save Appreciation</Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Award Types Modal */}
            <Dialog open={awardOpen} onOpenChange={setAwardOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Manage Award Types</DialogTitle>
                    </DialogHeader>
                    <form
                        className="flex flex-wrap items-end gap-2 border-b pb-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            router.post('/awards', awardForm, {
                                preserveScroll: true,
                                onSuccess: () => {
                                    toast.success('Award type added.');
                                    setAwardForm({ title: '', color_code: '#3b82f6', summary: '' });
                                },
                            });
                        }}
                    >
                        <div className="flex-1 space-y-1">
                            <Label className="text-xs">Title *</Label>
                            <Input required value={awardForm.title} onChange={(e) => setAwardForm({ ...awardForm, title: e.target.value })} placeholder="Employee of the Month" className="h-8 text-xs" />
                        </div>
                        <div className="w-20 space-y-1">
                            <Label className="text-xs">Color</Label>
                            <Input type="color" value={awardForm.color_code} onChange={(e) => setAwardForm({ ...awardForm, color_code: e.target.value })} className="h-8 p-1" />
                        </div>
                        <Button type="submit" size="sm" className="h-8 text-xs">Add</Button>
                    </form>
                    <div className="max-h-60 overflow-y-auto divide-y text-xs">
                        {awards.map((a) => (
                            <div key={a.id} className="flex items-center justify-between py-2">
                                <span className="font-medium" style={{ color: a.color_code }}>{a.title}</span>
                                {can.delete && (
                                    <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => router.delete(`/awards/${a.id}`, { preserveScroll: true })}>
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
