import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface DataTableColumn<TData> {
    id: string;
    header: string;
    accessorKey?: keyof TData;
    sortable?: boolean;
    hideable?: boolean;
    align?: 'left' | 'right' | 'center';
    cell?: (row: TData) => ReactNode;
}

interface DataTableProps<TData extends { id: string | number }> {
    data: TData[];
    columns: DataTableColumn<TData>[];
    bulkActions?: (selectedRows: TData[], clearSelection: () => void) => ReactNode;
    toolbarExtra?: ReactNode;
    emptyText?: string;
}

export function DataTable<TData extends { id: string | number }>({
    data,
    columns,
    bulkActions,
    toolbarExtra,
    emptyText = 'No records found.',
}: DataTableProps<TData>) {
    const [sortCol, setSortCol] = useState<string | null>(null);
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [hiddenCols, setHiddenCols] = useState<string[]>([]);
    const [selectedIds, setSelectedIds] = useState<Array<string | number>>([]);

    const visibleColumns = useMemo(
        () => columns.filter((c) => !hiddenCols.includes(c.id)),
        [columns, hiddenCols],
    );

    const sortedData = useMemo(() => {
        if (!sortCol) return data;
        const col = columns.find((c) => c.id === sortCol);
        if (!col?.accessorKey) return data;
        const key = col.accessorKey;

        return [...data].sort((a, b) => {
            const av = String(a[key] ?? '').toLowerCase();
            const bv = String(b[key] ?? '').toLowerCase();
            const cmp = av.localeCompare(bv, undefined, { numeric: true });
            return sortDir === 'asc' ? cmp : -cmp;
        });
    }, [data, columns, sortCol, sortDir]);

    const toggleSort = (colId: string) => {
        if (sortCol === colId) {
            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortCol(colId);
            setSortDir('asc');
        }
    };

    const toggleColumn = (colId: string) => {
        setHiddenCols((prev) =>
            prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId],
        );
    };

    const allSelected = sortedData.length > 0 && selectedIds.length === sortedData.length;
    const toggleAll = () => {
        setSelectedIds(allSelected ? [] : sortedData.map((r) => r.id));
    };

    const toggleRow = (id: string | number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
        );
    };

    const selectedRows = data.filter((r) => selectedIds.includes(r.id));

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    {selectedRows.length > 0 && bulkActions && (
                        <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs">
                            <span className="font-semibold text-primary">
                                {selectedRows.length} selected
                            </span>
                            {bulkActions(selectedRows, () => setSelectedIds([]))}
                        </div>
                    )}
                    {toolbarExtra}
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                            <Columns3 className="h-3.5 w-3.5" /> Columns
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                        {columns
                            .filter((col) => col.hideable !== false)
                            .map((col) => {
                                const visible = !hiddenCols.includes(col.id);
                                return (
                                    <DropdownMenuItem
                                        key={col.id}
                                        onSelect={(e) => {
                                            e.preventDefault();
                                            toggleColumn(col.id);
                                        }}
                                        className="flex items-center justify-between"
                                    >
                                        <span>{col.header}</span>
                                        <Checkbox checked={visible} />
                                    </DropdownMenuItem>
                                );
                            })}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="w-10 px-4 py-2.5">
                                    <Checkbox
                                        checked={allSelected}
                                        onCheckedChange={toggleAll}
                                        aria-label="Select all"
                                    />
                                </th>
                                {visibleColumns.map((col) => {
                                    const canSort = col.sortable !== false && Boolean(col.accessorKey);
                                    const active = sortCol === col.id;
                                    return (
                                        <th
                                            key={col.id}
                                            className={`px-4 py-2.5 whitespace-nowrap ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''}`}
                                        >
                                            {canSort ? (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSort(col.id)}
                                                    className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                                                >
                                                    {col.header}
                                                    {active ? (
                                                        sortDir === 'asc' ? (
                                                            <ArrowUp className="h-3 w-3 text-primary" />
                                                        ) : (
                                                            <ArrowDown className="h-3 w-3 text-primary" />
                                                        )
                                                    ) : (
                                                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                                                    )}
                                                </button>
                                            ) : (
                                                col.header
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {sortedData.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={visibleColumns.length + 1}
                                        className="px-4 py-10 text-center text-xs text-muted-foreground"
                                    >
                                        {emptyText}
                                    </td>
                                </tr>
                            ) : (
                                sortedData.map((row) => (
                                    <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                        <td className="px-4 py-2.5">
                                            <Checkbox
                                                checked={selectedIds.includes(row.id)}
                                                onCheckedChange={() => toggleRow(row.id)}
                                                aria-label={`Select row ${row.id}`}
                                            />
                                        </td>
                                        {visibleColumns.map((col) => (
                                            <td
                                                key={col.id}
                                                className={`px-4 py-2.5 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : ''}`}
                                            >
                                                {col.cell
                                                    ? col.cell(row)
                                                    : col.accessorKey
                                                        ? String(row[col.accessorKey] ?? '—')
                                                        : '—'}
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
