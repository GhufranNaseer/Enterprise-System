import { useForm } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { LeaveTypeItem, OptionItem } from '../types';

const GENDERS = [
    { id: 'male', label: 'Male' },
    { id: 'female', label: 'Female' },
    { id: 'others', label: 'Others' },
];

const MARITAL_STATUSES = [
    { id: 'married', label: 'Married' },
    { id: 'unmarried', label: 'Unmarried / Single' },
];

export function LeaveTypeFormDrawer({
    open,
    onOpenChange,
    editingType,
    departments,
    designations,
    roles,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingType: LeaveTypeItem | null;
    departments: OptionItem[];
    designations: OptionItem[];
    roles: OptionItem[];
}) {
    const [modalTab, setModalTab] = useState<'general' | 'entitlement' | 'applicability'>('general');
    const [deptSearch, setDeptSearch] = useState('');
    const [desigSearch, setDesigSearch] = useState('');

    const allDeptIds = useMemo(() => departments.map((d) => String(d.id)), [departments]);
    const allDesigIds = useMemo(() => designations.map((d) => String(d.id)), [designations]);
    const allRoleIds = useMemo(() => roles.map((r) => String(r.id)), [roles]);

    const form = useForm({
        name: '',
        badge_code: '',
        color: '#0F29C0',
        annual_quota: 8,
        monthly_limit: 0,
        paid: true,
        show_in_report_grid: true,
        show_in_report_csv: true,
        show_counter_on_create: true,
        effective_after: '' as string | number,
        effective_type: 'days' as 'days' | 'months',
        unused_leave: 'carry forward' as 'carry forward' | 'lapse' | 'paid',
        encashed: false,
        allowed_probation: true,
        allowed_notice: true,
        gender: ['male', 'female', 'others'] as string[],
        marital_status: ['married', 'unmarried'] as string[],
        department: allDeptIds,
        designation: allDesigIds,
        role: allRoleIds,
        quota_sync_mode: 'preserve_custom' as 'preserve_custom' | 'overwrite_all' | 'none',
    });

    useEffect(() => {
        if (!open) return;
        setModalTab('general');
        setDeptSearch('');
        setDesigSearch('');
        if (editingType) {
            form.setData({
                name: editingType.name,
                badge_code: editingType.badge_code ?? '',
                color: editingType.color || '#0F29C0',
                annual_quota: editingType.annual_quota,
                monthly_limit: editingType.monthly_limit,
                paid: editingType.paid,
                show_in_report_grid: editingType.show_in_report_grid,
                show_in_report_csv: editingType.show_in_report_csv,
                show_counter_on_create: editingType.show_counter_on_create,
                effective_after: editingType.effective_after !== null ? editingType.effective_after : '',
                effective_type: editingType.effective_type || 'days',
                unused_leave: editingType.unused_leave || 'carry forward',
                encashed: editingType.encashed,
                allowed_probation: editingType.allowed_probation,
                allowed_notice: editingType.allowed_notice,
                gender: editingType.gender.length > 0 ? editingType.gender : ['male', 'female', 'others'],
                marital_status: editingType.marital_status.length > 0 ? editingType.marital_status : ['married', 'unmarried'],
                department: editingType.department.length > 0 ? editingType.department : allDeptIds,
                designation: editingType.designation.length > 0 ? editingType.designation : allDesigIds,
                role: editingType.role.length > 0 ? editingType.role : allRoleIds,
                quota_sync_mode: 'preserve_custom',
            });
        } else {
            form.setData({
                name: '',
                badge_code: '',
                color: '#0F29C0',
                annual_quota: 8,
                monthly_limit: 0,
                paid: true,
                show_in_report_grid: true,
                show_in_report_csv: true,
                show_counter_on_create: true,
                effective_after: '',
                effective_type: 'days',
                unused_leave: 'carry forward',
                encashed: false,
                allowed_probation: true,
                allowed_notice: true,
                gender: ['male', 'female', 'others'],
                marital_status: ['married', 'unmarried'],
                department: allDeptIds,
                designation: allDesigIds,
                role: allRoleIds,
                quota_sync_mode: 'preserve_custom',
            });
        }
        form.clearErrors();
    }, [open, editingType]);

    const toggleArrayItem = (field: 'gender' | 'marital_status' | 'department' | 'designation' | 'role', value: string) => {
        const current = form.data[field];
        form.setData(field, current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            effective_after: data.effective_after === '' || data.effective_after === null ? null : Number(data.effective_after),
        }));

        if (editingType) {
            form.put(`/settings/leave-types/${editingType.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    toast.success(`Leave type "${form.data.name}" updated.`);
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update leave type.'),
            });
        } else {
            form.post('/settings/leave-types', {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    toast.success('Leave type created and assigned to employees.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to create leave type.'),
            });
        }
    };

    const filteredDepts = useMemo(() => {
        const q = deptSearch.trim().toLowerCase();
        return q ? departments.filter((d) => d.name.toLowerCase().includes(q)) : departments;
    }, [departments, deptSearch]);

    const filteredDesignations = useMemo(() => {
        const q = desigSearch.trim().toLowerCase();
        return q ? designations.filter((d) => d.name.toLowerCase().includes(q)) : designations;
    }, [designations, desigSearch]);

    return (
        <ActionDrawer
            open={open}
            onOpenChange={onOpenChange}
            title={editingType ? `Edit Leave Type — ${editingType.name}` : 'Add New Leave Type'}
            description="Configure General quota rules, Entitlement conditions, and Applicability scopes"
            size="xl"
            footer={
                <>
                    <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="submit" form="leave-type-form" size="sm" disabled={form.processing}>
                        {editingType ? 'Save Changes' : 'Create Leave Type'}
                    </Button>
                </>
            }
        >
            <form id="leave-type-form" onSubmit={submit} className="space-y-4">
                <Tabs value={modalTab} onValueChange={(v) => setModalTab(v as 'general' | 'entitlement' | 'applicability')}>
                    <TabsList aria-label="Leave type configuration sections" className="w-full justify-start">
                        <TabsTrigger value="general">General</TabsTrigger>
                        <TabsTrigger value="entitlement">Entitlement</TabsTrigger>
                        <TabsTrigger value="applicability">Applicability</TabsTrigger>
                    </TabsList>

                    <TabsContent value="general" className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label required>Leave Type</Label>
                                <Input
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="e.g. Casual"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Leave Paid Status</Label>
                                <Select value={form.data.paid ? '1' : '0'} onValueChange={(v) => form.setData('paid', v === '1')}>
                                    <SelectTrigger className="h-9">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Paid</SelectItem>
                                        <SelectItem value="0">Unpaid</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label required>No. of Leaves (Annual Quota)</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={365}
                                    required
                                    value={form.data.annual_quota}
                                    onChange={(e) => form.setData('annual_quota', Number(e.target.value))}
                                    className="tabular-nums"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label required>Monthly Limit</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={31}
                                    required
                                    value={form.data.monthly_limit}
                                    onChange={(e) => form.setData('monthly_limit', Number(e.target.value))}
                                    className="tabular-nums"
                                />
                                <p className="text-[11px] text-muted-foreground">0 = no monthly limit</p>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Color Code</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        value={form.data.color}
                                        onChange={(e) => form.setData('color', e.target.value)}
                                        className="font-mono"
                                    />
                                    <input
                                        type="color"
                                        aria-label="Pick leave type color"
                                        value={/^#[0-9a-fA-F]{6}$/.test(form.data.color) ? form.data.color : '#0F29C0'}
                                        onChange={(e) => form.setData('color', e.target.value)}
                                        className="h-9 w-10 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0.5"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Badge / Short Code</Label>
                                <Input
                                    value={form.data.badge_code}
                                    onChange={(e) => form.setData('badge_code', e.target.value)}
                                    placeholder="e.g. CL, EL, S"
                                    maxLength={10}
                                />
                            </div>
                        </div>

                        <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                            {[
                                ['show_in_report_grid', 'Show in Report Grid', 'Display column in online attendance grid'] as const,
                                ['show_in_report_csv', 'Show in CSV Export', 'Include column in exported CSV files'] as const,
                                ['show_counter_on_create', 'Show Counter on Apply', 'Display balance card on Apply Leave'] as const,
                            ].map(([field, title, desc]) => (
                                <label key={field} className="flex items-start gap-2.5 text-xs cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="mt-0.5"
                                        checked={form.data[field]}
                                        onChange={(e) => form.setData(field, e.target.checked)}
                                    />
                                    <div>
                                        <div className="font-medium text-foreground">{title}</div>
                                        <div className="text-[11px] text-muted-foreground">{desc}</div>
                                    </div>
                                </label>
                            ))}
                        </Card>

                        {editingType && (
                            <Card className="space-y-2 border-primary/25 bg-primary/5 p-3.5">
                                <Label className="text-xs font-semibold">Quota Propagation Rule</Label>
                                <Select
                                    value={form.data.quota_sync_mode}
                                    onValueChange={(v) =>
                                        form.setData('quota_sync_mode', v as 'preserve_custom' | 'overwrite_all' | 'none')
                                    }
                                >
                                    <SelectTrigger className="h-9 bg-background">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="preserve_custom">
                                            Update standard employees &amp; preserve custom overrides (Recommended)
                                        </SelectItem>
                                        <SelectItem value="overwrite_all">
                                            Overwrite ALL employees (including {editingType.custom_overrides_count} custom overrides)
                                        </SelectItem>
                                        <SelectItem value="none">Only apply to future employees</SelectItem>
                                    </SelectContent>
                                </Select>
                            </Card>
                        )}
                    </TabsContent>

                    <TabsContent value="entitlement" className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Effective After Joining</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        type="number"
                                        min={0}
                                        placeholder="0 (Immediate)"
                                        value={form.data.effective_after}
                                        onChange={(e) => form.setData('effective_after', e.target.value)}
                                    />
                                    <Select
                                        value={form.data.effective_type}
                                        onValueChange={(v) => form.setData('effective_type', v as 'days' | 'months')}
                                    >
                                        <SelectTrigger className="h-9 w-32 shrink-0">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="days">Days</SelectItem>
                                            <SelectItem value="months">Months</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Unused Leaves Handling</Label>
                                <Select
                                    value={form.data.unused_leave}
                                    onValueChange={(v) => form.setData('unused_leave', v as 'carry forward' | 'lapse' | 'paid')}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="carry forward">Carry Forward</SelectItem>
                                        <SelectItem value="lapse">Lapse at Cycle End</SelectItem>
                                        <SelectItem value="paid">Paid / Encashable</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                            {[
                                ['allowed_probation', 'Allowed in Probation Period'] as const,
                                ['allowed_notice', 'Allowed in Notice Period'] as const,
                                ['encashed', 'Allow Encashment'] as const,
                            ].map(([field, label]) => (
                                <label key={field} className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.data[field]}
                                        onChange={(e) => form.setData(field, e.target.checked)}
                                    />
                                    {label}
                                </label>
                            ))}
                        </Card>
                    </TabsContent>

                    <TabsContent value="applicability" className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Card className="p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">Gender ({form.data.gender.length})</Label>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('gender', ['male', 'female', 'others'])}
                                        className="text-[11px] text-primary hover:underline cursor-pointer"
                                    >
                                        Select All
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    {GENDERS.map((g) => (
                                        <label key={g.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={form.data.gender.includes(g.id)}
                                                onChange={() => toggleArrayItem('gender', g.id)}
                                            />
                                            {g.label}
                                        </label>
                                    ))}
                                </div>
                            </Card>

                            <Card className="p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">Marital Status ({form.data.marital_status.length})</Label>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('marital_status', ['married', 'unmarried'])}
                                        className="text-[11px] text-primary hover:underline cursor-pointer"
                                    >
                                        Select All
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    {MARITAL_STATUSES.map((m) => (
                                        <label key={m.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={form.data.marital_status.includes(m.id)}
                                                onChange={() => toggleArrayItem('marital_status', m.id)}
                                            />
                                            {m.label}
                                        </label>
                                    ))}
                                </div>
                            </Card>
                        </div>

                        <Card className="p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-semibold">Roles ({form.data.role.length} / {roles.length})</Label>
                                <div className="flex gap-3 text-[11px]">
                                    <button type="button" onClick={() => form.setData('role', allRoleIds)} className="text-primary hover:underline cursor-pointer">Select All</button>
                                    <button type="button" onClick={() => form.setData('role', [])} className="text-muted-foreground hover:underline cursor-pointer">Clear</button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                {roles.map((r) => (
                                    <label key={r.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={form.data.role.includes(String(r.id))}
                                            onChange={() => toggleArrayItem('role', String(r.id))}
                                        />
                                        <span className="truncate">{r.display_name || r.name}</span>
                                    </label>
                                ))}
                            </div>
                        </Card>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Card className="p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">Departments ({form.data.department.length} / {departments.length})</Label>
                                    <div className="flex gap-3 text-[11px]">
                                        <button type="button" onClick={() => form.setData('department', allDeptIds)} className="text-primary hover:underline cursor-pointer">Select All</button>
                                        <button type="button" onClick={() => form.setData('department', [])} className="text-muted-foreground hover:underline cursor-pointer">Clear</button>
                                    </div>
                                </div>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                    <Input value={deptSearch} onChange={(e) => setDeptSearch(e.target.value)} placeholder="Search department..." className="h-8 pl-8 text-xs" />
                                </div>
                                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                                    {filteredDepts.map((d) => (
                                        <label key={d.id} className="flex items-center gap-2 text-xs cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={form.data.department.includes(String(d.id))}
                                                onChange={() => toggleArrayItem('department', String(d.id))}
                                            />
                                            <span className="truncate">{d.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </Card>

                            <Card className="p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">Designations ({form.data.designation.length} / {designations.length})</Label>
                                    <div className="flex gap-3 text-[11px]">
                                        <button type="button" onClick={() => form.setData('designation', allDesigIds)} className="text-primary hover:underline cursor-pointer">Select All</button>
                                        <button type="button" onClick={() => form.setData('designation', [])} className="text-muted-foreground hover:underline cursor-pointer">Clear</button>
                                    </div>
                                </div>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                    <Input value={desigSearch} onChange={(e) => setDesigSearch(e.target.value)} placeholder="Search designation..." className="h-8 pl-8 text-xs" />
                                </div>
                                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                                    {filteredDesignations.map((d) => (
                                        <label key={d.id} className="flex items-center gap-2 text-xs cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={form.data.designation.includes(String(d.id))}
                                                onChange={() => toggleArrayItem('designation', String(d.id))}
                                            />
                                            <span className="truncate">{d.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </Card>
                        </div>
                    </TabsContent>
                </Tabs>
            </form>
        </ActionDrawer>
    );
}
