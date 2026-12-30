import { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import {
    Calendar as CalendarIcon,
    Check,
    Eye,
    Kanban,
    LayoutGrid,
    MoreHorizontal,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Table as TableIcon,
    Trash2,
    X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { KpiStrip } from '@/components/erp/KpiStrip';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { EmptyState } from '@/components/erp/EmptyState';
import { TablePagination } from '@/components/erp/TablePagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FileUpload } from '@/components/ui/file-upload';
import { Input } from '@/components/ui/input';
import { Label, Skeleton } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { MODULES } from '@/data/modules';
import { REVENUE_TREND_DATA } from '@/data/dashboard';
import type { DemoRecord, ModuleKey, ModuleViewPattern } from '@/types';

interface ModulePageProps {
    moduleKey: ModuleKey;
}

export default function ModulePage({ moduleKey }: ModulePageProps) {
    const def = MODULES[moduleKey];

    const [view, setView] = useState<ModuleViewPattern>(def.preferredView);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [perPage, setPerPage] = useState(15);
    const [loadingDemo, setLoadingDemo] = useState(false);

    // Drawers & Dialogs
    const [formDrawerOpen, setFormDrawerOpen] = useState(false);
    const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
    const [activeRecord, setActiveRecord] = useState<DemoRecord | null>(null);
    const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);

    // Demo form state
    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [formDates, setFormDates] = useState<Record<string, Date | undefined>>({});
    const [formFiles, setFormFiles] = useState<File[]>([]);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    const filteredRecords = useMemo(() => {
        const q = search.trim().toLowerCase();
        return def.records.filter((r) => {
            if (statusFilter !== 'all' && r.status !== statusFilter) return false;
            if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
            if (!q) return true;
            return (
                r.code.toLowerCase().includes(q) ||
                r.title.toLowerCase().includes(q) ||
                (r.subtitle ?? '').toLowerCase().includes(q) ||
                (r.owner ?? '').toLowerCase().includes(q) ||
                (r.category ?? '').toLowerCase().includes(q)
            );
        });
    }, [def.records, search, statusFilter, categoryFilter]);

    const openCreate = () => {
        setFormMode('create');
        setActiveRecord(null);
        setFormValues({});
        setFormDates({});
        setFormFiles([]);
        setFormErrors({});
        setFormDrawerOpen(true);
    };

    const openEdit = (record: DemoRecord) => {
        setFormMode('edit');
        setActiveRecord(record);
        setFormValues({
            [def.formFields[0]?.name ?? 'title']: record.title,
        });
        setFormFiles([]);
        setFormErrors({});
        setFormDrawerOpen(true);
    };

    const openDetail = (record: DemoRecord) => {
        setActiveRecord(record);
        setDetailDrawerOpen(true);
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const nextErrors: Record<string, string> = {};
        def.formFields.forEach((field) => {
            if (field.required) {
                const hasVal =
                    field.type === 'date'
                        ? Boolean(formDates[field.name])
                        : Boolean((formValues[field.name] ?? '').trim());
                if (!hasVal) {
                    nextErrors[field.name] = `${field.label} is required.`;
                }
            }
        });

        if (Object.keys(nextErrors).length > 0) {
            setFormErrors(nextErrors);
            return;
        }

        setFormDrawerOpen(false);
        toast.success(
            formMode === 'create'
                ? `${def.title} demo record validated (no database write in Phase 1).`
                : `${activeRecord?.code ?? 'Record'} edit validated (demo mode).`,
        );
    };

    const triggerSkeletonPreview = () => {
        setLoadingDemo(true);
        window.setTimeout(() => setLoadingDemo(false), 900);
    };

    const toggleRow = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
        );
    };

    const toggleAll = () => {
        if (selectedIds.length === filteredRecords.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredRecords.map((r) => r.id));
        }
    };

    const renderRowActions = (row: DemoRecord) => (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.code}`}>
                    <MoreHorizontal className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openDetail(row)}>
                    <Eye /> View Details
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openEdit(row)}>
                    <Pencil /> Edit
                </DropdownMenuItem>
                {def.supportsApprovals && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onSelect={() => {
                                setActiveRecord(row);
                                setApproveDialogOpen(true);
                            }}
                            className="text-emerald-600 focus:text-emerald-600"
                        >
                            <Check /> Approve (Demo)
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => {
                                setActiveRecord(row);
                                setRejectDialogOpen(true);
                            }}
                            className="text-amber-600 focus:text-amber-600"
                        >
                            <X /> Reject (Demo)
                        </DropdownMenuItem>
                    </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={() => {
                        setActiveRecord(row);
                        setDeleteDialogOpen(true);
                    }}
                    className="text-destructive focus:text-destructive"
                >
                    <Trash2 /> Delete
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    const renderSettingsView = () => (
        <Tabs defaultValue="general" className="w-full">
            <TabsList>
                <TabsTrigger value="general">General</TabsTrigger>
                <TabsTrigger value="appearance">Appearance</TabsTrigger>
                <TabsTrigger value="notifications">Notifications</TabsTrigger>
                <TabsTrigger value="modules">Modules</TabsTrigger>
            </TabsList>
            <TabsContent value="general">
                <Card>
                    <CardHeader>
                        <CardTitle>Organization Profile</CardTitle>
                        <CardDescription>UI preview — settings persist in Phase 2.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label>Company Name</Label>
                            <Input defaultValue="Badar Expo Solutions" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Default Timezone</Label>
                            <Select defaultValue="asia-karachi">
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="asia-karachi">Asia/Karachi (PKT)</SelectItem>
                                    <SelectItem value="utc">UTC</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label>Head Office Address</Label>
                            <Textarea defaultValue="Karachi, Pakistan (Demo placeholder)" />
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="appearance">
                <Card>
                    <CardHeader>
                        <CardTitle>Interface Preferences</CardTitle>
                        <CardDescription>Use the top bar toggle to switch Light/Dark mode live.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-xs font-medium">Compact table density</div>
                                <div className="text-[11px] text-muted-foreground">Recommended for desktop ERP workflows</div>
                            </div>
                            <Switch defaultChecked />
                        </div>
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-xs font-medium">Persist sidebar state</div>
                                <div className="text-[11px] text-muted-foreground">Saves collapsed/expanded state locally</div>
                            </div>
                            <Switch defaultChecked />
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="notifications">
                <Card>
                    <CardHeader>
                        <CardTitle>Notification Channels (Preview)</CardTitle>
                        <CardDescription>Actual dispatch rules will migrate from legacy Worksuite.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {['Email Notifications', 'In-App Notifications', 'Push Notifications (FCM)'].map((label) => (
                            <div key={label} className="flex items-center justify-between">
                                <span className="text-xs font-medium">{label}</span>
                                <Switch defaultChecked={label !== 'Push Notifications (FCM)'} />
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="modules">
                <Card>
                    <CardHeader>
                        <CardTitle>Active ERP Domains</CardTitle>
                        <CardDescription>Modular monolith boundaries frozen for the revamp.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {['CRM', 'HR / Employees', 'HR / Leaves', 'HR / Attendance', 'Work Orders', 'Projects & Tasks', 'Inventory', 'Procurement', 'Finance'].map((mod) => (
                            <div key={mod} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                                <span className="text-xs font-medium">{mod}</span>
                                <Badge variant="success">Planned</Badge>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    );

    const renderViewContent = () => {
        if (def.preferredView === 'settings') {
            return renderSettingsView();
        }

        if (loadingDemo) {
            return (
                <Card className="p-4 space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-4">
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-4 flex-1" />
                            <Skeleton className="h-4 w-24 hidden sm:block" />
                            <Skeleton className="h-5 w-16" />
                        </div>
                    ))}
                </Card>
            );
        }

        if (filteredRecords.length === 0) {
            return (
                <EmptyState
                    title={`No ${def.title.toLowerCase()} matched`}
                    description="Adjust your search query or clear filters to view demo records."
                    actionLabel="Clear Filters"
                    onAction={() => {
                        setSearch('');
                        setStatusFilter('all');
                        setCategoryFilter('all');
                    }}
                />
            );
        }

        if (view === 'analytics') {
            return (
                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Module Activity Snapshot (Demo)</CardTitle>
                            <CardDescription>Illustrative chart preview for reporting layouts</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={REVENUE_TREND_DATA}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                                        <Tooltip contentStyle={{ backgroundColor: 'var(--popover)', borderColor: 'var(--border)', fontSize: 12 }} />
                                        <Bar dataKey="orders" name="Records" fill="#2563eb" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>
                    {renderTable()}
                </div>
            );
        }

        if (view === 'kanban') {
            const groups = def.filters.statuses.slice(0, 4);
            return (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {groups.map((status) => {
                        const items = filteredRecords.filter((r) => r.status === status);
                        return (
                            <div key={status} className="rounded-md border border-border bg-muted/30 p-2.5 space-y-2 min-h-[240px]">
                                <div className="flex items-center justify-between px-1">
                                    <span className="text-xs font-semibold text-foreground">{status}</span>
                                    <Badge variant="secondary">{items.length}</Badge>
                                </div>
                                {items.length === 0 ? (
                                    <div className="rounded border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
                                        No items
                                    </div>
                                ) : (
                                    items.map((item) => (
                                        <Card key={item.id} className="p-3 space-y-2 hover:border-ring/50 transition-colors">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-mono text-[10px] text-muted-foreground">{item.code}</span>
                                                {renderRowActions(item)}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => openDetail(item)}
                                                className="text-left text-xs font-medium text-foreground hover:text-primary cursor-pointer"
                                            >
                                                {item.title}
                                            </button>
                                            {item.subtitle && (
                                                <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
                                            )}
                                            <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
                                                <span>{item.owner ?? item.category ?? '—'}</span>
                                                <span className="tabular-nums">{item.date ?? ''}</span>
                                            </div>
                                        </Card>
                                    ))
                                )}
                            </div>
                        );
                    })}
                </div>
            );
        }

        if (view === 'cards' || view === 'calendar') {
            return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredRecords.map((item) => (
                        <Card key={item.id} className="p-4 flex flex-col justify-between gap-3 hover:border-ring/50 transition-colors">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] text-muted-foreground">{item.code}</span>
                                    <Badge variant={item.statusVariant}>{item.status}</Badge>
                                </div>
                                <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                                {item.subtitle && (
                                    <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                                )}
                            </div>

                            {typeof item.progress === 'number' && (
                                <div className="space-y-1">
                                    <div className="flex justify-between text-[11px] text-muted-foreground">
                                        <span>Progress (Demo)</span>
                                        <span className="tabular-nums font-medium text-foreground">{item.progress}%</span>
                                    </div>
                                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-primary"
                                            style={{ width: `${item.progress}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
                                <span>{item.date ?? item.owner ?? item.category ?? '—'}</span>
                                <div className="flex items-center gap-1">
                                    <Button variant="ghost" size="sm" onClick={() => openDetail(item)}>
                                        View
                                    </Button>
                                    {renderRowActions(item)}
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            );
        }

        if (view === 'matrix') {
            const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
            const statuses = ['P', 'P', 'L', 'P', 'P', '-', '-'];
            return (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                    <th className="px-4 py-2.5 text-left">Employee</th>
                                    {days.map((d) => (
                                        <th key={d} className="px-3 py-2.5 text-center">{d}</th>
                                    ))}
                                    <th className="px-4 py-2.5 text-right">Today</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredRecords.map((row) => (
                                    <tr key={row.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-2.5">
                                            <div className="font-medium text-foreground">{row.title}</div>
                                            <div className="text-[11px] text-muted-foreground">{row.code}</div>
                                        </td>
                                        {statuses.map((s, idx) => (
                                            <td key={idx} className="px-3 py-2.5 text-center">
                                                <Badge
                                                    variant={
                                                        s === 'P'
                                                            ? 'success'
                                                            : s === 'L'
                                                                ? 'warning'
                                                                : 'secondary'
                                                    }
                                                >
                                                    {s}
                                                </Badge>
                                            </td>
                                        ))}
                                        <td className="px-4 py-2.5 text-right">
                                            <Badge variant={row.statusVariant}>{row.status}</Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            );
        }

        return renderTable();
    };

    const renderTable = () => (
        <Card className="overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                            <th className="w-10 px-4 py-2.5">
                                <Checkbox
                                    checked={
                                        filteredRecords.length > 0 &&
                                        selectedIds.length === filteredRecords.length
                                    }
                                    onCheckedChange={toggleAll}
                                    aria-label="Select all"
                                />
                            </th>
                            {def.columns.map((col) => (
                                <th
                                    key={col.key}
                                    className={`px-4 py-2.5 ${col.align === 'right' ? 'text-right' : ''}`}
                                >
                                    {col.label}
                                </th>
                            ))}
                            <th className="w-14 px-4 py-2.5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {filteredRecords.map((row) => (
                            <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                <td className="px-4 py-2.5">
                                    <Checkbox
                                        checked={selectedIds.includes(row.id)}
                                        onCheckedChange={() => toggleRow(row.id)}
                                        aria-label={`Select ${row.code}`}
                                    />
                                </td>
                                {def.columns.map((col) => {
                                    if (col.key === 'code') {
                                        return (
                                            <td key={col.key} className="px-4 py-2.5 font-mono text-[11px] font-medium text-muted-foreground">
                                                {row.code}
                                            </td>
                                        );
                                    }
                                    if (col.key === 'title') {
                                        return (
                                            <td key={col.key} className="px-4 py-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openDetail(row)}
                                                    className="text-left font-medium text-foreground hover:text-primary cursor-pointer"
                                                >
                                                    {row.title}
                                                </button>
                                                {row.subtitle && (
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {row.subtitle}
                                                    </div>
                                                )}
                                            </td>
                                        );
                                    }
                                    if (col.key === 'status') {
                                        return (
                                            <td key={col.key} className="px-4 py-2.5">
                                                <Badge variant={row.statusVariant}>{row.status}</Badge>
                                            </td>
                                        );
                                    }
                                    const val = (row as unknown as Record<string, string | undefined>)[col.key];
                                    return (
                                        <td
                                            key={col.key}
                                            className={`px-4 py-2.5 text-muted-foreground tabular-nums ${col.align === 'right' ? 'text-right font-medium text-foreground' : ''}`}
                                        >
                                            {val ?? '—'}
                                        </td>
                                    );
                                })}
                                <td className="px-4 py-2.5 text-right">{renderRowActions(row)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Responsive Mobile Card List */}
            <div className="md:hidden divide-y divide-border">
                {filteredRecords.map((row) => (
                    <div key={row.id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <span className="font-mono text-[10px] text-muted-foreground">{row.code}</span>
                                <button
                                    type="button"
                                    onClick={() => openDetail(row)}
                                    className="block text-left text-xs font-semibold text-foreground hover:text-primary"
                                >
                                    {row.title}
                                </button>
                                {row.subtitle && (
                                    <p className="text-[11px] text-muted-foreground">{row.subtitle}</p>
                                )}
                            </div>
                            {renderRowActions(row)}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                            <Badge variant={row.statusVariant}>{row.status}</Badge>
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                                {row.amount ?? row.date ?? row.owner ?? ''}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Footer Pagination Shell */}
            <TablePagination
                currentPage={1}
                lastPage={Math.max(1, Math.ceil(filteredRecords.length / perPage))}
                total={filteredRecords.length}
                perPage={perPage}
                prevPageUrl={null}
                nextPageUrl={null}
                label="records"
                onPerPageChange={(size) => setPerPage(size)}
            />
        </Card>
    );

    return (
        <AppLayout>
            <Head title={def.title} />

            <PageHeader
                title={def.title}
                description={def.description}
                breadcrumbs={[
                    { label: 'Home', href: '/dashboard' },
                    { label: def.group },
                    { label: def.title },
                ]}
                badge={<Badge variant="outline">Demo Data</Badge>}
                actions={
                    <>
                        {def.preferredView !== 'settings' && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={triggerSkeletonPreview}
                                title="Preview loading skeleton"
                            >
                                <RefreshCw className={loadingDemo ? 'animate-spin' : ''} />
                                Loading State
                            </Button>
                        )}
                        <Button
                            onClick={() => {
                                if (def.preferredView === 'settings') {
                                    toast.success('Demo preferences saved locally.');
                                } else {
                                    openCreate();
                                }
                            }}
                        >
                            <Plus />
                            {def.primaryActionLabel}
                        </Button>
                    </>
                }
            />

            <div className="space-y-4">
                {def.metrics.length > 0 && <KpiStrip metrics={def.metrics} />}

                {/* Toolbar: Search, Filters & View Switcher */}
                {def.preferredView !== 'settings' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-64">
                                <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder={`Search ${def.title.toLowerCase()}...`}
                                    className="pl-8"
                                />
                            </div>

                            {def.filters.statuses.length > 0 && (
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className="w-36">
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        {def.filters.statuses.map((s) => (
                                            <SelectItem key={s} value={s}>{s}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            {def.filters.categories && def.filters.categories.length > 0 && (
                                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                    <SelectTrigger className="w-40">
                                        <SelectValue placeholder="Category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Categories</SelectItem>
                                        {def.filters.categories.map((c) => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            {selectedIds.length > 0 && (
                                <Badge variant="default">
                                    {selectedIds.length} selected
                                </Badge>
                            )}
                        </div>

                        {def.availableViews && def.availableViews.length > 1 && (
                            <div className="inline-flex items-center rounded-md border border-border bg-muted p-0.5 self-start sm:self-auto">
                                {def.availableViews.map((v) => {
                                    const Icon =
                                        v === 'kanban'
                                            ? Kanban
                                            : v === 'cards'
                                                ? LayoutGrid
                                                : v === 'calendar'
                                                    ? CalendarIcon
                                                    : TableIcon;
                                    return (
                                        <button
                                            key={v}
                                            type="button"
                                            onClick={() => setView(v)}
                                            className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                                                view === v
                                                    ? 'bg-card text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <Icon className="h-3.5 w-3.5" />
                                            {v}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {renderViewContent()}
            </div>

            {/* Standardized Create / Edit Slide-Over Drawer */}
            <ActionDrawer
                open={formDrawerOpen}
                onOpenChange={setFormDrawerOpen}
                title={formMode === 'create' ? def.primaryActionLabel : `Edit ${activeRecord?.code ?? def.title}`}
                description="Demo UI form with client-side validation. No database write occurs in Phase 1."
                badge={<Badge variant="outline">{formMode === 'create' ? 'Create' : 'Edit'}</Badge>}
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setFormDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="erp-module-form">
                            {formMode === 'create' ? 'Validate & Save (Demo)' : 'Save Changes (Demo)'}
                        </Button>
                    </>
                }
            >
                <form id="erp-module-form" onSubmit={handleFormSubmit} className="space-y-4">
                    {def.formFields.map((field) => {
                        const err = formErrors[field.name];
                        return (
                            <div key={field.name} className="space-y-1.5">
                                <Label required={field.required}>{field.label}</Label>

                                {field.type === 'text' || field.type === 'number' ? (
                                    <Input
                                        type={field.type}
                                        placeholder={field.placeholder}
                                        value={formValues[field.name] ?? ''}
                                        aria-invalid={Boolean(err)}
                                        onChange={(e) => {
                                            setFormValues((p) => ({ ...p, [field.name]: e.target.value }));
                                            setFormErrors((p) => ({ ...p, [field.name]: '' }));
                                        }}
                                    />
                                ) : field.type === 'textarea' ? (
                                    <Textarea
                                        placeholder={field.placeholder}
                                        value={formValues[field.name] ?? ''}
                                        aria-invalid={Boolean(err)}
                                        onChange={(e) => {
                                            setFormValues((p) => ({ ...p, [field.name]: e.target.value }));
                                            setFormErrors((p) => ({ ...p, [field.name]: '' }));
                                        }}
                                    />
                                ) : field.type === 'select' ? (
                                    <Select
                                        value={formValues[field.name] ?? ''}
                                        onValueChange={(v) => {
                                            setFormValues((p) => ({ ...p, [field.name]: v }));
                                            setFormErrors((p) => ({ ...p, [field.name]: '' }));
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder={`Select ${field.label.toLowerCase()}...`} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(field.options ?? []).map((opt) => (
                                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : field.type === 'combobox' ? (
                                    <Combobox
                                        value={formValues[field.name] ?? ''}
                                        onValueChange={(v) => {
                                            setFormValues((p) => ({ ...p, [field.name]: v }));
                                            setFormErrors((p) => ({ ...p, [field.name]: '' }));
                                        }}
                                        options={(field.options ?? []).map((opt) => ({
                                            value: opt,
                                            label: opt,
                                        }))}
                                        placeholder={`Search ${field.label.toLowerCase()}...`}
                                    />
                                ) : field.type === 'date' ? (
                                    <DatePicker
                                        value={formDates[field.name]}
                                        onChange={(d) => {
                                            setFormDates((p) => ({ ...p, [field.name]: d }));
                                            setFormErrors((p) => ({ ...p, [field.name]: '' }));
                                        }}
                                    />
                                ) : (
                                    <FileUpload files={formFiles} onChange={setFormFiles} />
                                )}

                                {err && <p className="text-[11px] font-medium text-destructive">{err}</p>}
                            </div>
                        );
                    })}
                </form>
            </ActionDrawer>

            {/* View Details Drawer */}
            <ActionDrawer
                open={detailDrawerOpen}
                onOpenChange={setDetailDrawerOpen}
                title={activeRecord?.title ?? 'Record Details'}
                description={activeRecord ? `${activeRecord.code} · ${def.title}` : undefined}
                badge={
                    activeRecord ? (
                        <Badge variant={activeRecord.statusVariant}>{activeRecord.status}</Badge>
                    ) : null
                }
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setDetailDrawerOpen(false)}>
                            Close
                        </Button>
                        {activeRecord && (
                            <Button
                                onClick={() => {
                                    setDetailDrawerOpen(false);
                                    openEdit(activeRecord);
                                }}
                            >
                                <Pencil /> Edit Record
                            </Button>
                        )}
                    </>
                }
            >
                {activeRecord && (
                    <div className="space-y-4">
                        <Card className="divide-y divide-border">
                            {[
                                { label: 'Reference Code', value: activeRecord.code },
                                { label: 'Summary', value: activeRecord.subtitle ?? '—' },
                                { label: 'Category', value: activeRecord.category ?? '—' },
                                { label: 'Owner / Assignee', value: activeRecord.owner ?? '—' },
                                { label: 'Date', value: activeRecord.date ?? '—' },
                                { label: 'Value / Metric', value: activeRecord.amount ?? '—' },
                            ].map((item) => (
                                <div key={item.label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                                    <span className="text-muted-foreground">{item.label}</span>
                                    <span className="font-medium text-foreground text-right">{item.value}</span>
                                </div>
                            ))}
                        </Card>
                        <div className="rounded-md border border-dashed border-border p-3 text-[11px] text-muted-foreground">
                            Demo preview only. Live audit trail, attachments, comments, and workflow actions will connect in Phase 2.
                        </div>
                    </div>
                )}
            </ActionDrawer>

            {/* Standardized Approve / Reject / Delete Confirmation Dialogs */}
            <ConfirmDialog
                open={approveDialogOpen}
                onOpenChange={setApproveDialogOpen}
                title={`Approve ${activeRecord?.code ?? ''}?`}
                description="Demo confirmation dialog — no approval hierarchy or status mutation is executed in Phase 1."
                confirmLabel="Approve (Demo)"
                variant="success"
                onConfirm={() => toast.success(`Demo approval triggered for ${activeRecord?.code}.`)}
            />

            <ConfirmDialog
                open={rejectDialogOpen}
                onOpenChange={setRejectDialogOpen}
                title={`Reject ${activeRecord?.code ?? ''}?`}
                description="Demo confirmation dialog — provide an optional rejection reason preview."
                confirmLabel="Reject (Demo)"
                variant="destructive"
                onConfirm={() => toast.warning(`Demo rejection triggered for ${activeRecord?.code}.`)}
            >
                <div className="space-y-1.5">
                    <Label>Rejection Reason (optional)</Label>
                    <Textarea placeholder="Enter reason for rejection..." />
                </div>
            </ConfirmDialog>

            <ConfirmDialog
                open={deleteDialogOpen}
                onOpenChange={setDeleteDialogOpen}
                title={`Delete ${activeRecord?.code ?? 'record'}?`}
                description="Demo confirmation dialog — no records are actually deleted in Phase 1."
                confirmLabel="Delete (Demo)"
                variant="destructive"
                onConfirm={() => toast.error(`Demo delete triggered for ${activeRecord?.code}.`)}
            />
        </AppLayout>
    );
}
