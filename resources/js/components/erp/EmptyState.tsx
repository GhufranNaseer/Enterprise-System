import { type ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
    icon?: ReactNode;
    className?: string;
}

export function EmptyState({
    title,
    description,
    actionLabel,
    onAction,
    icon,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-card px-6 py-12 text-center',
                className,
            )}
        >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                {icon ?? <Inbox className="h-5 w-5" />}
            </div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
            {actionLabel && onAction && (
                <Button size="sm" onClick={onAction} className="mt-4">
                    {actionLabel}
                </Button>
            )}
        </div>
    );
}
