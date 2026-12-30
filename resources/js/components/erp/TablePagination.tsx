import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const DEFAULT_PAGE_SIZES = [10, 15, 25, 50, 100];

interface TablePaginationProps {
    currentPage: number;
    lastPage: number;
    total: number;
    perPage: number;
    prevPageUrl: string | null;
    nextPageUrl: string | null;
    onPerPageChange?: (size: number) => void;
    label?: string;
    pageSizes?: number[];
}

export function TablePagination({
    currentPage,
    lastPage,
    total,
    perPage,
    prevPageUrl,
    nextPageUrl,
    onPerPageChange,
    label = 'records',
    pageSizes = DEFAULT_PAGE_SIZES,
}: TablePaginationProps) {
    const from = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const to = Math.min(currentPage * perPage, total);

    const handleVisit = (url: string | null) => {
        if (!url) return;
        router.visit(url, { preserveScroll: true, preserveState: true });
    };

    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                    <span>Rows per page</span>
                    <Select
                        value={String(perPage)}
                        onValueChange={(v) => onPerPageChange?.(Number(v))}
                    >
                        <SelectTrigger className="h-7 w-[68px] text-[11px]">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {pageSizes.map((size) => (
                                <SelectItem key={size} value={String(size)}>
                                    {size}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <span>
                    Showing <strong className="text-foreground">{from}–{to}</strong> of{' '}
                    <strong className="text-foreground">{total.toLocaleString()}</strong> {label}
                </span>
            </div>

            <div className="flex items-center gap-1.5">
                <span className="mr-1 tabular-nums">
                    Page <strong className="text-foreground">{currentPage}</strong> of{' '}
                    <strong className="text-foreground">{Math.max(1, lastPage)}</strong>
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!prevPageUrl}
                    onClick={() => handleVisit(prevPageUrl)}
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!nextPageUrl}
                    onClick={() => handleVisit(nextPageUrl)}
                >
                    Next
                </Button>
            </div>
        </div>
    );
}
