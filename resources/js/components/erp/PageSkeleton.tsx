import { Skeleton } from '@/components/ui/skeleton';

export function PageSkeleton() {
    return (
        <div className="space-y-4" aria-busy="true" aria-live="polite" aria-label="Loading page">
            {/* Header skeleton */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
                <div className="space-y-2">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-6 w-52" />
                    <Skeleton className="h-3.5 w-72 max-w-full" />
                </div>
                <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-24" />
                    <Skeleton className="h-8 w-28" />
                </div>
            </div>

            {/* KPI Strip skeleton */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="rounded-lg border border-border bg-card p-3.5 space-y-2"
                    >
                        <div className="flex items-center justify-between">
                            <Skeleton className="h-3 w-20" />
                            <Skeleton className="h-4 w-4 rounded-sm" />
                        </div>
                        <Skeleton className="h-6 w-16" />
                        <Skeleton className="h-2.5 w-24" />
                    </div>
                ))}
            </div>

            {/* Main content cards skeleton */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <div className="xl:col-span-2 rounded-lg border border-border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-7 w-24" />
                    </div>
                    <Skeleton className="h-56 w-full" />
                </div>
                <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                    <Skeleton className="h-4 w-36" />
                    <div className="space-y-2.5">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div key={i} className="flex items-center gap-3">
                                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                                <div className="flex-1 space-y-1.5">
                                    <Skeleton className="h-3 w-3/4" />
                                    <Skeleton className="h-2.5 w-1/2" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
