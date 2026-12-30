import * as React from 'react';
import { cn } from '@/lib/utils';

const Label = React.forwardRef<
    HTMLLabelElement,
    React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }
>(({ className, required, children, ...props }, ref) => (
    <label
        ref={ref}
        className={cn(
            'text-xs font-medium leading-none text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
            className,
        )}
        {...props}
    >
        {children}
        {required && <span className="ml-0.5 text-destructive">*</span>}
    </label>
));
Label.displayName = 'Label';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn('animate-pulse rounded-md bg-muted', className)}
            {...props}
        />
    );
}

export { Label, Skeleton };
