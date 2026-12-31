import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

const Tabs = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.Root>,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Root ref={ref} className={cn('min-w-0', className)} {...props} />
));
Tabs.displayName = TabsPrimitive.Root.displayName;

const TabsList = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.List>,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, forwardedRef) => {
    const innerRef = React.useRef<HTMLDivElement | null>(null);

    const setRefs = React.useCallback(
        (node: HTMLDivElement | null) => {
            innerRef.current = node;
            if (typeof forwardedRef === 'function') {
                forwardedRef(node);
            } else if (forwardedRef) {
                forwardedRef.current = node;
            }
        },
        [forwardedRef],
    );

    React.useEffect(() => {
        const scroller = innerRef.current;
        if (!scroller) return;

        const revealActiveTab = () => {
            const active = scroller.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
            if (!active) return;

            const pad = 24;
            const leftEdge = active.offsetLeft - pad;
            const rightEdge = active.offsetLeft + active.offsetWidth + pad;

            if (leftEdge < scroller.scrollLeft) {
                scroller.scrollTo({ left: Math.max(0, leftEdge), behavior: 'smooth' });
            } else if (rightEdge > scroller.scrollLeft + scroller.clientWidth) {
                scroller.scrollTo({
                    left: Math.min(scroller.scrollWidth - scroller.clientWidth, rightEdge - scroller.clientWidth),
                    behavior: 'smooth',
                });
            }
        };

        revealActiveTab();

        const mutationObserver = new MutationObserver(revealActiveTab);
        mutationObserver.observe(scroller, {
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-selected'],
        });

        let intersectionObserver: IntersectionObserver | null = null;
        if (typeof CSS !== 'undefined' && !CSS.supports('animation-timeline', 'scroll()')) {
            const first = scroller.firstElementChild;
            const last = scroller.lastElementChild;
            if (first && last) {
                intersectionObserver = new IntersectionObserver(
                    (entries) => {
                        for (const { target, intersectionRatio } of entries) {
                            if (target === first) {
                                scroller.classList.toggle('more-start', intersectionRatio < 1);
                            }
                            if (target === last) {
                                scroller.classList.toggle('more-end', intersectionRatio < 1);
                            }
                        }
                    },
                    { root: scroller, threshold: 1, rootMargin: '1px' },
                );
                intersectionObserver.observe(first);
                intersectionObserver.observe(last);
            }
        }

        return () => {
            mutationObserver.disconnect();
            intersectionObserver?.disconnect();
        };
    }, []);

    return (
        <TabsPrimitive.List
            ref={setRefs}
            className={cn(
                'erp-tablist-scroller flex h-9 w-full max-w-full min-w-0 flex-nowrap items-center justify-start gap-0.5 rounded-md border border-border/60 bg-muted p-0.5 text-muted-foreground',
                className,
            )}
            {...props}
        />
    );
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.Trigger>,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Trigger
        ref={ref}
        className={cn(
            'erp-tab-trigger relative inline-flex flex-none shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs aria-selected:after:absolute aria-selected:after:inset-x-1.5 aria-selected:after:bottom-0 aria-selected:after:border-b-2 aria-selected:after:border-primary cursor-pointer',
            className,
        )}
        {...props}
    />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Content
        ref={ref}
        className={cn('mt-3 min-w-0 focus-visible:outline-none', className)}
        {...props}
    />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
