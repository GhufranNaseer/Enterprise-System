import { router } from '@inertiajs/react';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    EyeOff,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LeaveTypeItem, OptionItem } from '../types';

export function LeaveTypesPanel({
    leaveTypes,
    departments,
    designations,
    roles,
    onCreate,
    onEdit,
}: {
    leaveTypes: LeaveTypeItem[];
    departments: OptionItem[];
    designations: OptionItem[];
    roles: OptionItem[];
    onCreate: () => void;
    onEdit: (lt: LeaveTypeItem) => void;
}) {
    const [expandedTypeId, setExpandedTypeId] = useState<number | null>(null);
    const [syncModeConfirm, setSyncModeConfirm] = useState<'preserve_custom' | 'overwrite_all' | null>(null);
    const [deletingType, setDeletingType] = useState<LeaveTypeItem | null>(null);
    const [syncingQuotas, setSyncingQuotas] = useState(false);

    const deptMap = useMemo(() => new Map(departments.map((d) => [String(d.id), d.name])), [departments]);
    const desigMap = useMemo(() => new Map(designations.map((d) => [String(d.id), d.name])), [designations]);
    const roleMap = useMemo(() => new Map(roles.map((r) => [String(r.id), r.display_name || r.name])), [roles]);

    const runSyncAllQuotas = (mode: 'preserve_custom' | 'overwrite_all') => {
        setSyncingQuotas(true);
        router.post(
            '/settings/leave-types/sync-quotas',
            { mode },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Employee leave quotas synced.'),
                onError: () => toast.error('Failed to sync leave quotas.'),
                onFinish: () => {
                    setSyncingQuotas(false);
                    setSyncModeConfirm(null);
                },
            },
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                    Configure company-wide annual leave quotas, monthly limits, entitlement tenure, and department/designation/role applicability.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" disabled={syncingQuotas}>
                                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncingQuotas ? 'animate-spin' : ''}`} />
                                Sync All Employee Quotas
                                <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-72">
                            <DropdownMenuItem onClick={() => setSyncModeConfirm('preserve_custom')}>
                                <div className="space-y-0.5">
                                    <div className="text-xs font-medium">Sync Missing (Keep Custom Quotas)</div>
                                    <div className="text-[11px] text-muted-foreground">
                                        Backfills missing quotas without overwriting custom employee overrides.
                                    </div>
                                </div>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSyncModeConfirm('overwrite_all')}>
                                <div className="space-y-0.5">
                                    <div className="text-xs font-medium text-destructive">Overwrite All Employee Quotas</div>
                                    <div className="text-[11px] text-muted-foreground">
                                        Resets every employee&apos;s quota to match global Leave Type numbers.
                                    </div>
                                </div>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Button size="sm" onClick={onCreate}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Add New Leave Type
                    </Button>
                </div>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Configured Leave Types" tabIndex={0}>
                    <table className="w-full text-left text-xs">
                        <caption className="sr-only">Company leave types and quota settings</caption>
                        <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Leave Type</th>
                                <th scope="col" className="px-4 py-3 font-semibold">No. of Leaves</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Monthly Limit</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Paid Status</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Departments</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Designations &amp; Roles</th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {leaveTypes.map((lt) => {
                                const isExpanded = expandedTypeId === lt.id;
                                const deptCount = lt.department.length;
                                const desigCount = lt.designation.length;
                                const roleCount = lt.role.length;

                                return (
                                    <tr key={lt.id} className="align-top hover:bg-muted/20">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2 font-semibold text-foreground">
                                                <span
                                                    className="h-3 w-3 shrink-0 rounded-full border border-border"
                                                    style={{ backgroundColor: lt.color }}
                                                />
                                                <span>{lt.name}</span>
                                                {lt.badge_code && (
                                                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                                                        {lt.badge_code}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                                {lt.show_counter_on_create ? (
                                                    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                                        <CheckCircle2 className="h-2.5 w-2.5" />
                                                        Quota Visible on Apply
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                                        <EyeOff className="h-2.5 w-2.5" />
                                                        Quota Hidden on Apply
                                                    </span>
                                                )}
                                                {lt.custom_overrides_count > 0 && (
                                                    <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                                                        {lt.custom_overrides_count} custom quotas
                                                    </Badge>
                                                )}
                                            </div>
                                        </td>

                                        <td className="px-4 py-3 font-semibold tabular-nums text-sm">{lt.annual_quota}</td>
                                        <td className="px-4 py-3 tabular-nums">{lt.monthly_limit > 0 ? lt.monthly_limit : '—'}</td>
                                        <td className="px-4 py-3">
                                            <Badge variant={lt.paid ? 'success' : 'outline'}>{lt.paid ? 'Paid' : 'Unpaid'}</Badge>
                                        </td>

                                        <td className="px-4 py-3">
                                            <Badge variant="outline" className="font-normal">
                                                {deptCount === 0 || deptCount >= departments.length
                                                    ? `All Departments (${departments.length})`
                                                    : `${deptCount} / ${departments.length} Departments`}
                                            </Badge>
                                            {isExpanded && lt.department.length > 0 && (
                                                <ol className="mt-2 max-h-44 list-decimal space-y-0.5 overflow-y-auto pl-4 text-[11px] text-muted-foreground">
                                                    {lt.department.map((id) => (
                                                        <li key={id}>{deptMap.get(String(id)) ?? `#${id}`}</li>
                                                    ))}
                                                </ol>
                                            )}
                                        </td>

                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Badge variant="outline" className="font-normal">
                                                    {desigCount === 0 || desigCount >= designations.length
                                                        ? `All Designations (${designations.length})`
                                                        : `${desigCount} / ${designations.length} Designations`}
                                                </Badge>
                                                <Badge variant="secondary" className="font-normal">
                                                    {roleCount === 0 || roleCount >= roles.length
                                                        ? `All Roles (${roles.length})`
                                                        : `${roleCount} Roles`}
                                                </Badge>
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedTypeId(isExpanded ? null : lt.id)}
                                                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                                                >
                                                    {isExpanded ? (
                                                        <>
                                                            Hide list <ChevronUp className="h-3 w-3" />
                                                        </>
                                                    ) : (
                                                        <>
                                                            View list <ChevronDown className="h-3 w-3" />
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                            {isExpanded && (
                                                <div className="mt-2 space-y-2">
                                                    {lt.role.length > 0 && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            <span className="font-semibold text-foreground">Roles: </span>
                                                            {lt.role.map((id) => roleMap.get(String(id)) ?? `#${id}`).join(', ')}
                                                        </div>
                                                    )}
                                                    {lt.designation.length > 0 && (
                                                        <ol className="max-h-44 list-decimal space-y-0.5 overflow-y-auto pl-4 text-[11px] text-muted-foreground">
                                                            {lt.designation.map((id) => (
                                                                <li key={id}>{desigMap.get(String(id)) ?? `#${id}`}</li>
                                                            ))}
                                                        </ol>
                                                    )}
                                                </div>
                                            )}
                                        </td>

                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => onEdit(lt)}
                                                    className="h-7 px-2.5 text-xs"
                                                >
                                                    <Pencil className="mr-1 h-3 w-3" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setDeletingType(lt)}
                                                    className="h-7 px-2 text-destructive hover:text-destructive"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ConfirmDialog
                open={Boolean(deletingType)}
                onOpenChange={(o) => !o && setDeletingType(null)}
                title={`Delete leave type "${deletingType?.name ?? ''}"?`}
                description="This removes the leave type and its allocated quota rows."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deletingType) return;
                    router.delete(`/settings/leave-types/${deletingType.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.success(`Deleted "${deletingType.name}".`);
                            setDeletingType(null);
                        },
                    });
                }}
            />

            <ConfirmDialog
                open={Boolean(syncModeConfirm)}
                onOpenChange={(o) => !o && setSyncModeConfirm(null)}
                title={
                    syncModeConfirm === 'overwrite_all'
                        ? 'Overwrite All Employee Quotas?'
                        : 'Sync Missing Employee Quotas?'
                }
                description={
                    syncModeConfirm === 'overwrite_all'
                        ? 'Every employee quota will be reset to match the global Leave Type annual quota numbers.'
                        : 'Backfills any missing employee quota entries while preserving individual custom quota overrides.'
                }
                confirmLabel="Run Sync"
                variant={syncModeConfirm === 'overwrite_all' ? 'destructive' : 'default'}
                onConfirm={() => syncModeConfirm && runSyncAllQuotas(syncModeConfirm)}
            />
        </div>
    );
}
