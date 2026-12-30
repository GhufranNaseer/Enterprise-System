import type { DemoMetric } from '@/types';
import { cn } from '@/lib/utils';

interface KpiStripProps {
    metrics: DemoMetric[];
    className?: string;
}

const toneClasses: Record<NonNullable<DemoMetric['tone']>, string> = {
    neutral: 'text-muted-foreground',
    success: 'text-emerald-600 dark:text-emerald-400',
    warning: 'text-amber-600 dark:text-amber-400',
    danger: 'text-red-600 dark:text-red-400',
    info: 'text-sky-600 dark:text-sky-400',
};

export function KpiStrip({ metrics, className }: KpiStripProps) {
    return (
        <div
            className={cn(
                'grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-md border border-border bg-card overflow-hidden',
                className,
            )}
        >
            {metrics.map((metric) => (
                <div key={metric.label} className="px-4 py-3 flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                        {metric.label}
                    </span>
                    <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
                            {metric.value}
                        </span>
                        {metric.change && (
                            <span
                                className={cn(
                                    'text-[11px] font-medium whitespace-nowrap',
                                    toneClasses[metric.tone ?? 'neutral'],
                                )}
                            >
                                {metric.change}
                            </span>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
