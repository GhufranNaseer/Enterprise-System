import { type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Dialog, SheetContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

interface ActionDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    badge?: ReactNode;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    footer?: ReactNode;
    children: ReactNode;
    className?: string;
}

export function ActionDrawer({
    open,
    onOpenChange,
    title,
    description,
    badge,
    size = 'lg',
    footer,
    children,
    className,
}: ActionDrawerProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <SheetContent size={size} className={className}>
                <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border bg-card shrink-0">
                    <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <DialogTitle className="text-sm font-semibold">{title}</DialogTitle>
                            {badge}
                        </div>
                        {description && (
                            <DialogDescription className="text-xs text-muted-foreground">
                                {description}
                            </DialogDescription>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        aria-label="Close drawer"
                        className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer shrink-0"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-5 py-4 bg-background/40">
                    {children}
                </div>

                {footer && (
                    <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border bg-card shrink-0">
                        {footer}
                    </div>
                )}
            </SheetContent>
        </Dialog>
    );
}
