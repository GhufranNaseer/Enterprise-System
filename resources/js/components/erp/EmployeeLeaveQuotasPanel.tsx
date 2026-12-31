import { router } from '@inertiajs/react';
import { Check, EyeOff, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface EmployeeQuotaItem {
    leave_type_id: number;
    name: string;
    badge_code?: string | null;
    color: string;
    paid?: boolean;
    monthly_limit?: number;
    show_counter_on_create?: boolean;
    default_quota?: number | null;
    is_custom?: boolean;
    is_eligible?: boolean;
    allocated: number | null;
    used: number | null;
    remaining: number | null;
}

interface Props {
    employeeId: number;
    quotas: EmployeeQuotaItem[];
    canUpdate: boolean;
    compact?: boolean;
    onUpdated?: () => void;
}

export function EmployeeLeaveQuotasPanel({
    employeeId,
    quotas,
    canUpdate,
    compact = false,
    onUpdated,
}: Props) {
    const [drafts, setDrafts] = useState<Record<number, string>>({});
    const [savingTypeId, setSavingTypeId] = useState<number | null>(null);
    const [resetting, setResetting] = useState(false);

    useEffect(() => {
        const next: Record<number, string> = {};
        for (const q of quotas) {
            next[q.leave_type_id] = q.allocated !== null && q.allocated !== undefined ? String(q.allocated) : '0';
        }
        setDrafts(next);
    }, [quotas]);

    const visibleQuotas = canUpdate
        ? quotas
        : quotas.filter((q) => q.show_counter_on_create !== false && q.allocated !== null);

    const totalAllocated = visibleQuotas.reduce((sum, q) => sum + (Number(q.allocated) || 0), 0);
    const totalUsed = visibleQuotas.reduce((sum, q) => sum + (Number(q.used) || 0), 0);
    const totalRemaining = visibleQuotas.reduce((sum, q) => sum + (Number(q.remaining) || 0), 0);
    const hasCustom = quotas.some((q) => q.is_custom);

    const handleSaveQuota = (q: EmployeeQuotaItem) => {
        const raw = drafts[q.leave_type_id] ?? '0';
        const num = Number(raw);
        if (Number.isNaN(num) || num < 0 || num > 365) {
            toast.error('Please enter a valid leave quota between 0 and 365.');
            return;
        }

        setSavingTypeId(q.leave_type_id);
        router.put(
            `/employees/${employeeId}/leave-quotas/${q.leave_type_id}`,
            { allocated_days: num },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Updated ${q.name} quota to ${num} days.`);
                    onUpdated?.();
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update leave quota.'),
                onFinish: () => setSavingTypeId(null),
            },
        );
    };

    const handleResetDefaults = () => {
        if (!window.confirm('Reset all leave quotas for this employee back to global company defaults?')) {
            return;
        }
        setResetting(true);
        router.post(
            `/employees/${employeeId}/leave-quotas/reset`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Leave quotas reset to global defaults.');
                    onUpdated?.();
                },
                onError: () => toast.error('Failed to reset leave quotas.'),
                onFinish: () => setResetting(false),
            },
        );
    };

    return (
        <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline" className="font-normal">
                        Allocated: <strong className="ml-1 tabular-nums">{totalAllocated}</strong>
                    </Badge>
                    <Badge variant="outline" className="font-normal">
                        Taken: <strong className="ml-1 tabular-nums">{totalUsed}</strong>
                    </Badge>
                    <Badge variant="secondary" className="font-normal">
                        Remaining: <strong className="ml-1 tabular-nums text-primary">{totalRemaining}</strong>
                    </Badge>
                </div>

                {canUpdate && hasCustom && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resetting}
                        onClick={handleResetDefaults}
                        className="h-7 text-xs"
                    >
                        <RotateCcw className="mr-1.5 h-3 w-3" />
                        Reset to Company Defaults
                    </Button>
                )}
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b bg-muted/50 text-muted-foreground">
                            <tr>
                                <th className="px-3 py-2.5 font-semibold">Leave Type</th>
                                {!compact && <th className="px-3 py-2.5 font-semibold">Status</th>}
                                {canUpdate && <th className="px-3 py-2.5 font-semibold">Default</th>}
                                <th className="px-3 py-2.5 font-semibold">
                                    {canUpdate ? 'Employee Quota' : 'Allocated'}
                                </th>
                                <th className="px-3 py-2.5 font-semibold">Taken</th>
                                <th className="px-3 py-2.5 font-semibold">Remaining</th>
                                {canUpdate && <th className="px-3 py-2.5 text-right font-semibold">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {visibleQuotas.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                                        No leave quotas configured for this employee.
                                    </td>
                                </tr>
                            ) : (
                                visibleQuotas.map((q) => {
                                    const currentStr = q.allocated !== null && q.allocated !== undefined ? String(q.allocated) : '0';
                                    const draftVal = drafts[q.leave_type_id] ?? currentStr;
                                    const isDirty = Number(draftVal) !== Number(currentStr);

                                    return (
                                        <tr key={q.leave_type_id} className="hover:bg-muted/20">
                                            <td className="px-3 py-2.5 font-medium">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span
                                                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: q.color }}
                                                    />
                                                    <span>{q.name}</span>
                                                    {q.badge_code && (
                                                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                                            {q.badge_code}
                                                        </span>
                                                    )}
                                                    {q.is_custom && (
                                                        <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                                                            Custom
                                                        </Badge>
                                                    )}
                                                    {canUpdate && q.show_counter_on_create === false && (
                                                        <span
                                                            title="Counter hidden on employee Apply Leave screen"
                                                            className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground"
                                                        >
                                                            <EyeOff className="h-3 w-3" />
                                                        </span>
                                                    )}
                                                    {canUpdate && q.is_eligible === false && (
                                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                                                            Not Eligible by Role/Dept
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>

                                            {!compact && (
                                                <td className="px-3 py-2.5 text-muted-foreground">
                                                    {q.paid === false ? 'Unpaid' : 'Paid'}
                                                </td>
                                            )}

                                            {canUpdate && (
                                                <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                                                    {q.default_quota ?? '—'}
                                                </td>
                                            )}

                                            <td className="px-3 py-2.5">
                                                {canUpdate ? (
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        max={365}
                                                        step="0.5"
                                                        value={draftVal}
                                                        onChange={(e) =>
                                                            setDrafts((prev) => ({
                                                                ...prev,
                                                                [q.leave_type_id]: e.target.value,
                                                            }))
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                handleSaveQuota(q);
                                                            }
                                                        }}
                                                        className="h-7 w-20 text-xs tabular-nums"
                                                    />
                                                ) : (
                                                    <span className="tabular-nums">{q.allocated ?? '—'}</span>
                                                )}
                                            </td>

                                            <td className="px-3 py-2.5 tabular-nums">{q.used ?? '—'}</td>

                                            <td className="px-3 py-2.5 font-semibold tabular-nums">
                                                {q.remaining ?? '—'}
                                            </td>

                                            {canUpdate && (
                                                <td className="px-3 py-2.5 text-right">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={isDirty ? 'default' : 'outline'}
                                                        disabled={savingTypeId === q.leave_type_id}
                                                        onClick={() => handleSaveQuota(q)}
                                                        className="h-7 px-2.5 text-xs"
                                                    >
                                                        <Check className="mr-1 h-3 w-3" />
                                                        Save
                                                    </Button>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
