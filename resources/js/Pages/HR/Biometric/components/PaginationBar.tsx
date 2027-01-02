import React from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';

interface Props {
    currentPage: number;
    lastPage: number;
    total: number;
    pageParam: string;
    tab: string;
    onlyProp: string;
}

export const PaginationBar: React.FC<Props> = ({ currentPage, lastPage, total, pageParam, tab, onlyProp }) => {
    if (lastPage <= 1) return null;

    const goTo = (page: number) => {
        router.get('/biometric', { tab, [pageParam]: page }, {
            preserveState: true,
            preserveScroll: true,
            only: [onlyProp],
        });
    };

    const pages: number[] = [];
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(lastPage, currentPage + 2);
    for (let i = start; i <= end; i++) pages.push(i);

    return (
        <div className="flex items-center justify-between px-3 py-2 border-t text-xs text-muted-foreground">
            <span>Page {currentPage} of {lastPage} ({total} total)</span>
            <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => goTo(currentPage - 1)}>Prev</Button>
                {pages.map((p) => (
                    <Button key={p} size="sm" variant={p === currentPage ? 'default' : 'outline'} onClick={() => goTo(p)}>{p}</Button>
                ))}
                <Button size="sm" variant="outline" disabled={currentPage >= lastPage} onClick={() => goTo(currentPage + 1)}>Next</Button>
            </div>
        </div>
    );
};
