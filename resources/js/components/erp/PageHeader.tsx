import { type ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
    label: string;
    href?: string;
}

interface PageHeaderProps {
    title: string;
    description?: string;
    breadcrumbs?: BreadcrumbItem[];
    actions?: ReactNode;
    badge?: ReactNode;
    className?: string;
}

export function PageHeader({
    title,
    description,
    breadcrumbs = [],
    actions,
    badge,
    className,
}: PageHeaderProps) {
    return (
        <div
            className={cn(
                'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 mb-4 border-b border-border',
                className,
            )}
        >
            <div className="min-w-0 space-y-1">
                {breadcrumbs.length > 0 && (
                    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        {breadcrumbs.map((crumb, idx) => (
                            <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                                {idx > 0 && <ChevronRight className="h-3 w-3 opacity-60" />}
                                {crumb.href ? (
                                    <Link
                                        href={crumb.href}
                                        className="hover:text-foreground transition-colors"
                                    >
                                        {crumb.label}
                                    </Link>
                                ) : (
                                    <span className="text-foreground/80 font-medium">{crumb.label}</span>
                                )}
                            </span>
                        ))}
                    </nav>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg font-semibold tracking-tight text-foreground leading-tight">
                        {title}
                    </h1>
                    {badge}
                </div>

                {description && (
                    <p className="text-xs text-muted-foreground max-w-2xl">{description}</p>
                )}
            </div>

            {actions && (
                <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
            )}
        </div>
    );
}
