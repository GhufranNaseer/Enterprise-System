import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ChevronsDownUp, ChevronsUpDown, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export type ScopeValue = 'all' | 'added' | 'owned' | 'both' | 'none';

export interface PermissionSlotItem {
    id: number;
    name: string;
    display_name: string;
    description?: string | null;
    allowed: ScopeValue[];
    scope: ScopeValue;
}

export interface PermissionModuleRow {
    id: number;
    module_name: string;
    display_name: string;
    description?: string | null;
    slots: {
        add: PermissionSlotItem | null;
        view: PermissionSlotItem | null;
        edit: PermissionSlotItem | null;
        delete: PermissionSlotItem | null;
    };
    custom_permissions: PermissionSlotItem[];
    custom_count: number;
}

export const SCOPE_LABELS: Record<ScopeValue, string> = {
    all: 'All',
    added: 'Added',
    owned: 'Owned',
    both: 'Added & Owned',
    none: 'None',
};

const SCOPE_TONE: Record<ScopeValue, string> = {
    all: 'border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 font-medium',
    both: 'border-sky-500/30 bg-sky-500/8 text-sky-700 dark:text-sky-300 font-medium',
    owned: 'border-blue-500/30 bg-blue-500/8 text-blue-700 dark:text-blue-300 font-medium',
    added: 'border-amber-500/30 bg-amber-500/8 text-amber-700 dark:text-amber-300 font-medium',
    none: 'text-muted-foreground',
};

interface PermissionMatrixTableProps {
    modules: PermissionModuleRow[];
    /** Optional override map { permission_name: scope } so one static modules catalog can serve multiple roles */
    scopesMap?: Record<string, ScopeValue>;
    disabled?: boolean;
    savingPermId?: number | null;
    compact?: boolean;
    onChangeScope: (perm: PermissionSlotItem, newScope: ScopeValue) => void;
}

export function PermissionMatrixTable({
    modules,
    scopesMap,
    disabled = false,
    savingPermId = null,
    compact = false,
    onChangeScope,
}: PermissionMatrixTableProps) {
    const [query, setQuery] = useState('');
    const [expandedModules, setExpandedModules] = useState<Record<number, boolean>>({});

    const filteredModules = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return modules;
        return modules.filter((m) => {
            if (m.display_name.toLowerCase().includes(q) || m.module_name.toLowerCase().includes(q)) {
                return true;
            }
            return m.custom_permissions.some(
                (cp) => cp.display_name.toLowerCase().includes(q) || cp.name.toLowerCase().includes(q),
            );
        });
    }, [modules, query]);

    const toggleExpand = (modId: number) => {
        setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
    };

    const anyExpandable = filteredModules.some((m) => m.custom_count > 0);
    const allExpanded =
        anyExpandable &&
        filteredModules.filter((m) => m.custom_count > 0).every((m) => Boolean(expandedModules[m.id]));

    const toggleExpandAll = () => {
        if (allExpanded) {
            setExpandedModules({});
        } else {
            const next: Record<number, boolean> = {};
            filteredModules.forEach((m) => {
                if (m.custom_count > 0) next[m.id] = true;
            });
            setExpandedModules(next);
        }
    };

    const resolveScope = (perm: PermissionSlotItem): ScopeValue => {
        const raw = scopesMap ? (scopesMap[perm.name] ?? 'none') : perm.scope;
        if (perm.allowed.includes(raw)) {
            return raw;
        }
        return perm.allowed.includes('none') ? 'none' : (perm.allowed[0] ?? 'none');
    };

    const renderSelect = (perm: PermissionSlotItem | null) => {
        if (!perm) {
            return <span className="text-xs text-muted-foreground/60 select-none">—</span>;
        }
        const value = resolveScope(perm);
        const isSaving = savingPermId === perm.id;

        return (
            <Select
                value={value}
                disabled={disabled || isSaving}
                onValueChange={(v) => {
                    if (v !== value) {
                        onChangeScope(perm, v as ScopeValue);
                    }
                }}
            >
                <SelectTrigger
                    className={cn(
                        'h-7 text-[11px] transition-colors',
                        compact ? 'w-[108px]' : 'w-[126px]',
                        SCOPE_TONE[value],
                        isSaving && 'opacity-60',
                    )}
                >
                    <SelectValue>{SCOPE_LABELS[value] ?? value}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {perm.allowed.map((opt) => (
                        <SelectItem key={opt} value={opt} className="text-xs">
                            {SCOPE_LABELS[opt] ?? opt}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        );
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search module or sub-permission..."
                        className="h-8 pl-8 text-xs"
                    />
                </div>
                {anyExpandable && (
                    <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={toggleExpandAll}>
                        {allExpanded ? (
                            <>
                                <ChevronsDownUp className="mr-1.5 h-3.5 w-3.5" />
                                Collapse All More
                            </>
                        ) : (
                            <>
                                <ChevronsUpDown className="mr-1.5 h-3.5 w-3.5" />
                                Expand All More
                            </>
                        )}
                    </Button>
                )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-border bg-muted/60 text-muted-foreground">
                        <tr>
                            <th className="min-w-[170px] px-3.5 py-2.5 font-semibold">Module</th>
                            <th className="px-2.5 py-2.5 font-semibold">Add</th>
                            <th className="px-2.5 py-2.5 font-semibold">View</th>
                            <th className="px-2.5 py-2.5 font-semibold">Update</th>
                            <th className="px-2.5 py-2.5 font-semibold">Delete</th>
                            <th className="w-[100px] border-l border-border/60 px-2.5 py-2.5 text-center font-semibold">
                                More
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {filteredModules.map((mod) => {
                            const autoExpandForSearch =
                                query.trim() !== '' &&
                                !mod.display_name.toLowerCase().includes(query.trim().toLowerCase()) &&
                                mod.custom_count > 0;
                            const isExpanded = Boolean(expandedModules[mod.id] || autoExpandForSearch);

                            return (
                                <Fragment key={mod.id}>
                                    <tr className="hover:bg-muted/25 transition-colors">
                                        <td className="px-3.5 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-foreground">{mod.display_name}</span>
                                                {mod.custom_count > 0 && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                                        +{mod.custom_count}
                                                    </Badge>
                                                )}
                                            </div>
                                            {mod.description && !compact && (
                                                <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-1">
                                                    {mod.description}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-2.5 py-2">{renderSelect(mod.slots.add)}</td>
                                        <td className="px-2.5 py-2">{renderSelect(mod.slots.view)}</td>
                                        <td className="px-2.5 py-2">{renderSelect(mod.slots.edit)}</td>
                                        <td className="px-2.5 py-2">{renderSelect(mod.slots.delete)}</td>
                                        <td className="border-l border-border/60 bg-muted/20 px-2 py-2 text-center">
                                            {mod.custom_count > 0 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleExpand(mod.id)}
                                                    className={cn(
                                                        'inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                                                        isExpanded
                                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                                            : 'text-foreground hover:bg-muted',
                                                    )}
                                                >
                                                    More
                                                    {isExpanded ? (
                                                        <ChevronUp className="h-3 w-3" />
                                                    ) : (
                                                        <ChevronDown className="h-3 w-3" />
                                                    )}
                                                </button>
                                            ) : null}
                                        </td>
                                    </tr>

                                    {isExpanded && mod.custom_count > 0 && (
                                        <tr className="bg-muted/20">
                                            <td colSpan={6} className="px-4 py-3">
                                                <div className="rounded-md border border-border bg-background divide-y divide-border">
                                                    {mod.custom_permissions.map((cp) => (
                                                        <div
                                                            key={cp.id}
                                                            className="flex items-center justify-between gap-4 px-3.5 py-2 hover:bg-muted/30"
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="text-xs font-medium text-foreground">
                                                                    {cp.display_name}
                                                                </div>
                                                                <div className="font-mono text-[10px] text-muted-foreground">
                                                                    {cp.name}
                                                                </div>
                                                            </div>
                                                            <div className="shrink-0">{renderSelect(cp)}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
