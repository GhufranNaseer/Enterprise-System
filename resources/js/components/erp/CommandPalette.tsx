import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Command } from 'cmdk';
import { Moon, Search, Sun } from 'lucide-react';
import { ALL_NAV_ITEMS } from '@/config/navigation';
import { Dialog, DialogPortal, DialogOverlay } from '@/components/ui/dialog';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';

interface CommandPaletteProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onToggleTheme: () => void;
    isDark: boolean;
}

export function CommandPalette({
    open,
    onOpenChange,
    onToggleTheme,
    isDark,
}: CommandPaletteProps) {
    const [query, setQuery] = useState('');

    useEffect(() => {
        if (!open) setQuery('');
    }, [open]);

    const goTo = (href: string) => {
        onOpenChange(false);
        router.visit(href);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogPortal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    aria-label="Global command search"
                    className="fixed left-1/2 top-[15%] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-2xl animate-fade-in"
                >
                    <Command className="flex flex-col" label="Command Menu">
                        <div className="flex items-center border-b border-border px-3">
                            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                            <Command.Input
                                value={query}
                                onValueChange={setQuery}
                                placeholder="Jump to module, page, or action..."
                                className="flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                            />
                            <kbd className="hidden sm:inline-flex h-5 items-center rounded border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
                                ESC
                            </kbd>
                        </div>

                        <Command.List className="max-h-[340px] overflow-y-auto p-1.5">
                            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
                                No matching modules found.
                            </Command.Empty>

                            <Command.Group
                                heading="Modules & Pages"
                                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                            >
                                {ALL_NAV_ITEMS.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <Command.Item
                                            key={item.href}
                                            value={`${item.label} ${item.group} ${(item.keywords ?? []).join(' ')}`}
                                            onSelect={() => goTo(item.href)}
                                            className={cn(
                                                'flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground',
                                            )}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                <span className="font-medium truncate">{item.label}</span>
                                            </div>
                                            <span className="text-[10px] text-muted-foreground shrink-0">
                                                {item.group}
                                            </span>
                                        </Command.Item>
                                    );
                                })}
                            </Command.Group>

                            <Command.Separator className="my-1.5 h-px bg-border" />

                            <Command.Group
                                heading="Preferences"
                                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground"
                            >
                                <Command.Item
                                    onSelect={() => {
                                        onToggleTheme();
                                        onOpenChange(false);
                                    }}
                                    className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                                >
                                    {isDark ? (
                                        <Sun className="h-3.5 w-3.5 text-muted-foreground" />
                                    ) : (
                                        <Moon className="h-3.5 w-3.5 text-muted-foreground" />
                                    )}
                                    <span>Switch to {isDark ? 'Light' : 'Dark'} Theme</span>
                                </Command.Item>
                            </Command.Group>
                        </Command.List>
                    </Command>
                </DialogPrimitive.Content>
            </DialogPortal>
        </Dialog>
    );
}
