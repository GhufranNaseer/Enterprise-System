import { type ReactNode, useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    ChevronDown,
    ChevronRight,
    LogOut,
    Menu,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Settings,
    Sun,
    User,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import { NAV_GROUPS, PRIMARY_NAV_ITEMS } from '@/config/navigation';
import type { SharedProps } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CommandPalette } from '@/components/erp/CommandPalette';
import { PageSkeleton } from '@/components/erp/PageSkeleton';
import { Dialog, SheetContent } from '@/components/ui/dialog';

interface AppLayoutProps {
    children: ReactNode;
    title?: string;
}

const DEMO_NOTIFICATIONS = [
    { id: 'n1', title: 'Leave request awaiting review', meta: 'HR · 14m ago', unread: true },
    { id: 'n2', title: 'Work Order WO-2041 marked urgent', meta: 'Operations · 1h ago', unread: true },
    { id: 'n3', title: 'Purchase Order PO-0889 approved', meta: 'Procurement · 3h ago', unread: false },
];

export function AppLayout({ children }: AppLayoutProps) {
    const page = usePage<SharedProps>();
    const currentUrl = page.url.split('?')[0];
    const user = page.props.auth.user ?? {
        id: 0,
        name: 'Guest User',
        email: '',
        role: 'guest',
        roles: [],
        permissions: [],
        initials: 'G',
        image_url: null,
        department: '',
    };

    const [collapsed, setCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            return localStorage.getItem('pms-sidebar-collapsed') === '1';
        } catch {
            return false;
        }
    });

    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {};
        NAV_GROUPS.forEach((group) => {
            const hasActiveChild = group.items.some(
                (item) => currentUrl === item.href || currentUrl.startsWith(`${item.href}/`),
            );
            initial[group.id] = Boolean(group.defaultOpen || hasActiveChild);
        });
        return initial;
    });

    const [mobileOpen, setMobileOpen] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const [isNavigating, setIsNavigating] = useState(false);
    const [isDark, setIsDark] = useState<boolean>(() => {
        if (typeof document === 'undefined') return false;
        return document.documentElement.classList.contains('dark');
    });

    const flashError = page.props.flash?.error;
    useEffect(() => {
        if (flashError) {
            toast.error(flashError);
        }
    }, [flashError]);

    useEffect(() => {
        let showTimer: ReturnType<typeof setTimeout> | null = null;

        const clearTimer = () => {
            if (showTimer) {
                clearTimeout(showTimer);
                showTimer = null;
            }
        };

        const unbindStart = router.on('start', (event) => {
            if (event.detail.visit.preserveState && event.detail.visit.only.length > 0) {
                return;
            }
            clearTimer();
            showTimer = setTimeout(() => setIsNavigating(true), 120);
        });

        const stop = () => {
            clearTimer();
            setIsNavigating(false);
        };

        const unbindFinish = router.on('finish', stop);
        const unbindError = router.on('error', stop);
        const unbindHttpException = router.on('httpException', stop);
        const unbindNetworkError = router.on('networkError', stop);

        return () => {
            clearTimer();
            unbindStart();
            unbindFinish();
            unbindError();
            unbindHttpException();
            unbindNetworkError();
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        setMobileOpen(false);
        NAV_GROUPS.forEach((group) => {
            const hasActive = group.items.some(
                (item) => currentUrl === item.href || currentUrl.startsWith(`${item.href}/`),
            );
            if (hasActive) {
                setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
            }
        });
    }, [currentUrl]);

    const toggleCollapse = () => {
        setCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('pms-sidebar-collapsed', next ? '1' : '0');
            } catch {
                // ignore storage errors
            }
            return next;
        });
    };

    const toggleTheme = () => {
        setIsDark((prev) => {
            const next = !prev;
            document.documentElement.classList.toggle('dark', next);
            try {
                localStorage.setItem('pms-theme', next ? 'dark' : 'light');
            } catch {
                // ignore
            }
            return next;
        });
    };

    const canSeeItem = (perm?: string | string[]) => {
        if (!perm) return true;
        if (user.is_super_admin) return true;
        const scopes = user.permission_scopes;
        // Fallback when scopes haven't been hydrated (e.g. test fixtures)
        if (!scopes || Object.keys(scopes).length === 0) {
            return user.role === 'admin' || user.permissions.length === 0;
        }
        const list = Array.isArray(perm) ? perm : [perm];
        return list.some((p) => Boolean(scopes[p] && scopes[p] !== 'none'));
    };

    const disabledModules: string[] = (page.props as Record<string, any>).app?.disabled_modules ?? [];

    const visibleNavGroups = NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((it) => {
            const slug = it.href.replace(/^\//, '').split('/')[0];
            if (disabledModules.includes(slug)) return false;
            return canSeeItem(it.permission);
        }),
    })).filter((g) => g.items.length > 0);

    const isItemActive = (href: string) => {
        if (href === '/dashboard') {
            return currentUrl === '/' || currentUrl === '/dashboard';
        }
        return currentUrl === href || currentUrl.startsWith(`${href}/`);
    };

    const renderNavContent = (isCompact: boolean) => (
        <div className="flex h-full flex-col">
            {/* Brand Header */}
            <div
                className={cn(
                    'flex h-12 shrink-0 items-center border-b border-sidebar-border px-3',
                    isCompact ? 'justify-center' : 'justify-between',
                )}
            >
                <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
                    {(page.props as Record<string, any>).app?.logo_url ? (
                        <img
                            src={(page.props as Record<string, any>).app.logo_url}
                            alt="Logo"
                            className="h-7 w-7 shrink-0 rounded-md object-contain bg-card border border-border/60 p-0.5"
                        />
                    ) : (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold tracking-tight">
                            {((page.props as Record<string, any>).app?.name || 'ERP')
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((w: string) => w[0]?.toUpperCase())
                                .join('') || 'ER'}
                        </div>
                    )}
                    {!isCompact && (
                        <div className="min-w-0 leading-tight">
                            <div className="truncate text-xs font-semibold text-foreground">
                                {(page.props as Record<string, any>).app?.name || 'ERP System'}
                            </div>
                            <div className="truncate text-[10px] text-muted-foreground">
                                Enterprise ERP
                            </div>
                        </div>
                    )}
                </Link>
                {!isCompact && (
                    <button
                        type="button"
                        onClick={toggleCollapse}
                        className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground cursor-pointer"
                        aria-label="Collapse sidebar"
                    >
                        <PanelLeftClose className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {/* Search Trigger */}
            {!isCompact && (
                <div className="px-2.5 pt-2.5 pb-1.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setCommandOpen(true)}
                        className="flex h-8 w-full items-center justify-between gap-2 rounded-md border border-border bg-background/70 px-2.5 text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors cursor-pointer"
                    >
                        <span className="flex items-center gap-2 truncate">
                            <Search className="h-3.5 w-3.5 shrink-0" />
                            <span>Search modules...</span>
                        </span>
                        <kbd className="rounded border border-border bg-card px-1 text-[10px] font-medium">
                            ⌘K
                        </kbd>
                    </button>
                </div>
            )}

            {/* Navigation List */}
            <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-2" aria-label="Primary navigation">
                <div className="space-y-0.5">
                    {PRIMARY_NAV_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const active = isItemActive(item.href);
                        const linkNode = (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                                    isCompact && 'justify-center px-0 h-8',
                                    active
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                )}
                            >
                                <Icon className="h-4 w-4 shrink-0" />
                                {!isCompact && <span className="truncate">{item.label}</span>}
                            </Link>
                        );

                        return isCompact ? (
                            <Tooltip key={item.href}>
                                <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                                <TooltipContent side="right">{item.label}</TooltipContent>
                            </Tooltip>
                        ) : (
                            linkNode
                        );
                    })}
                </div>

                <div className="space-y-1">
                    {visibleNavGroups.map((group) => {
                        const isOpen = openGroups[group.id] ?? false;

                        if (isCompact) {
                            return (
                                <div key={group.id} className="space-y-0.5 pt-1 border-t border-sidebar-border/60">
                                    {group.items.map((item) => {
                                        const Icon = item.icon;
                                        const active = isItemActive(item.href);
                                        return (
                                            <Tooltip key={item.href}>
                                                <TooltipTrigger asChild>
                                                    <Link
                                                        href={item.href}
                                                        className={cn(
                                                            'flex h-8 w-full items-center justify-center rounded-md transition-colors',
                                                            active
                                                                ? 'bg-primary/10 text-primary'
                                                                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                                        )}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </Link>
                                                </TooltipTrigger>
                                                <TooltipContent side="right">
                                                    {item.label}
                                                </TooltipContent>
                                            </Tooltip>
                                        );
                                    })}
                                </div>
                            );
                        }

                        return (
                            <div key={group.id} className="space-y-0.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setOpenGroups((prev) => ({
                                            ...prev,
                                            [group.id]: !prev[group.id],
                                        }))
                                    }
                                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                    aria-expanded={isOpen}
                                >
                                    <span>{group.label}</span>
                                    {isOpen ? (
                                        <ChevronDown className="h-3 w-3 opacity-70" />
                                    ) : (
                                        <ChevronRight className="h-3 w-3 opacity-70" />
                                    )}
                                </button>

                                {isOpen && (
                                    <div className="space-y-0.5 pl-1">
                                        {group.items.map((item) => {
                                            const Icon = item.icon;
                                            const active = isItemActive(item.href);
                                            return (
                                                <Link
                                                    key={item.href}
                                                    href={item.href}
                                                    className={cn(
                                                        'flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                                                        active
                                                            ? 'bg-primary/10 text-primary'
                                                            : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                                    )}
                                                >
                                                    <span className="flex items-center gap-2.5 min-w-0">
                                                        <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                                                        <span className="truncate">{item.label}</span>
                                                    </span>
                                                    {item.badge && (
                                                        <span
                                                            className={cn(
                                                                'rounded-sm px-1.5 py-0.5 text-[10px] font-medium tabular-nums leading-none',
                                                                active
                                                                    ? 'bg-primary/15 text-primary'
                                                                    : 'bg-muted text-muted-foreground',
                                                            )}
                                                        >
                                                            {item.badge}
                                                        </span>
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </nav>

            {/* Sidebar Footer */}
            <div className="shrink-0 border-t border-sidebar-border p-2.5">
                {isCompact ? (
                    <button
                        type="button"
                        onClick={toggleCollapse}
                        className="flex h-8 w-full items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground cursor-pointer"
                        aria-label="Expand sidebar"
                    >
                        <PanelLeftOpen className="h-4 w-4" />
                    </button>
                ) : (
                    <div className="flex items-center justify-between gap-2 px-1">
                        <span className="text-[10px] font-medium text-muted-foreground">Badar Expo ERP</span>
                        <span className="text-[10px] text-muted-foreground">v2.0</span>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="flex min-h-screen bg-background text-foreground">
            {/* Desktop Fixed Sidebar */}
            <aside
                className={cn(
                    'hidden lg:block fixed inset-y-0 left-0 z-30 border-r border-sidebar-border bg-sidebar transition-[width] duration-200',
                    collapsed ? 'w-16' : 'w-60',
                )}
            >
                {renderNavContent(collapsed)}
            </aside>

            {/* Mobile Drawer Navigation */}
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent side="left" size="sm" className="w-72 p-0 bg-sidebar border-sidebar-border">
                    <div className="flex h-12 items-center justify-between border-b border-sidebar-border px-3">
                        <span className="text-xs font-semibold">Navigation</span>
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-md p-1 text-muted-foreground hover:bg-sidebar-accent cursor-pointer"
                            aria-label="Close navigation"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="flex-1 min-h-0">{renderNavContent(false)}</div>
                </SheetContent>
            </Dialog>

            {/* Main Content Shell */}
            <div
                className={cn(
                    'flex min-h-screen w-full flex-col transition-[padding] duration-200 min-w-0',
                    collapsed ? 'lg:pl-16' : 'lg:pl-60',
                )}
            >
                {/* Top Header Bar */}
                <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 backdrop-blur-xs px-3 sm:px-5">
                    <div className="flex items-center gap-2 min-w-0">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="lg:hidden"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Open menu"
                        >
                            <Menu className="h-4 w-4" />
                        </Button>

                        <button
                            type="button"
                            onClick={() => setCommandOpen(true)}
                            className="flex h-8 w-44 sm:w-64 md:w-72 items-center justify-between gap-2 rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground hover:border-ring/50 transition-colors cursor-pointer"
                        >
                            <span className="flex items-center gap-2 truncate">
                                <Search className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">Search ERP modules...</span>
                            </span>
                            <kbd className="hidden sm:inline-flex rounded border border-border bg-card px-1 text-[10px] font-medium">
                                ⌘K
                            </kbd>
                        </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* Theme Switcher */}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={toggleTheme}
                                    aria-label="Toggle color theme"
                                >
                                    {isDark ? (
                                        <Sun className="h-4 w-4" />
                                    ) : (
                                        <Moon className="h-4 w-4" />
                                    )}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>{isDark ? 'Light mode' : 'Dark mode'}</TooltipContent>
                        </Tooltip>

                        {/* Notifications Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="relative"
                                    aria-label="Notifications"
                                >
                                    <Bell className="h-4 w-4" />
                                    {((page.props as Record<string, any>).notifications?.unread_count ?? 0) > 0 && (
                                        <span className="absolute right-1 top-1 flex h-2 w-2 rounded-full bg-primary" />
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-80 p-0">
                                <div className="flex items-center justify-between border-b border-border px-3 py-2">
                                    <span className="text-xs font-semibold">
                                        Notifications ({(page.props as Record<string, any>).notifications?.unread_count ?? 0} unread)
                                    </span>
                                    {((page.props as Record<string, any>).notifications?.unread_count ?? 0) > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => router.post('/notifications/read-all', {}, { preserveScroll: true })}
                                            className="text-[11px] font-medium text-primary hover:underline"
                                        >
                                            Mark all read
                                        </button>
                                    )}
                                </div>
                                <div className="max-h-72 divide-y divide-border overflow-y-auto">
                                    {((page.props as Record<string, any>).notifications?.items ?? []).length === 0 ? (
                                        <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                                            No notifications yet.
                                        </div>
                                    ) : (
                                        ((page.props as Record<string, any>).notifications?.items ?? []).map((n: any) => (
                                            <DropdownMenuItem
                                                key={n.id}
                                                className={`flex cursor-pointer flex-col items-start gap-0.5 rounded-none px-3 py-2.5 ${n.unread ? 'bg-primary/5' : ''}`}
                                                onSelect={() => {
                                                    if (n.unread) {
                                                        router.post(`/notifications/${n.id}/read`, {}, {
                                                            preserveScroll: true,
                                                            onSuccess: () => router.visit(n.url || '/dashboard'),
                                                        });
                                                    } else {
                                                        router.visit(n.url || '/dashboard');
                                                    }
                                                }}
                                            >
                                                <div className="flex w-full items-center justify-between gap-2">
                                                    <span className="text-xs font-medium text-foreground">{n.title}</span>
                                                    <span className="shrink-0 text-[10px] text-muted-foreground">{n.time}</span>
                                                </div>
                                                <span className="line-clamp-2 text-[11px] text-muted-foreground">{n.body}</span>
                                            </DropdownMenuItem>
                                        ))
                                    )}
                                </div>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* User Profile Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    className="flex items-center gap-2 rounded-md pl-1 pr-2 py-1 hover:bg-accent transition-colors cursor-pointer"
                                >
                                    <Avatar className="h-6 w-6">
                                        {user.image_url && <AvatarImage src={user.image_url} alt={user.name} />}
                                        <AvatarFallback>{user.initials}</AvatarFallback>
                                    </Avatar>
                                    <span className="hidden sm:inline text-xs font-medium max-w-[130px] truncate">
                                        {user.name}
                                    </span>
                                    <ChevronDown className="h-3 w-3 text-muted-foreground hidden sm:inline" />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuLabel className="font-normal">
                                    <div className="flex flex-col space-y-0.5">
                                        <span className="text-xs font-semibold text-foreground">
                                            {user.name}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground truncate">
                                            {user.email}
                                        </span>
                                        <span className="text-[10px] text-primary font-medium pt-0.5">
                                            {user.role}
                                        </span>
                                    </div>
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                    <Link href={user.employee_id ? `/employees/${user.employee_id}` : '/employees'}>
                                        <User /> My Profile
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/settings">
                                        <Settings /> Settings
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    onSelect={() => router.post('/logout')}
                                    className="text-destructive focus:text-destructive"
                                >
                                    <LogOut /> Sign out
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 w-full min-w-0 px-3 sm:px-5 lg:px-6 py-4 sm:py-5">
                    {isNavigating ? <PageSkeleton /> : children}
                </main>
            </div>

            <CommandPalette
                open={commandOpen}
                onOpenChange={setCommandOpen}
                onToggleTheme={toggleTheme}
                isDark={isDark}
            />
        </div>
    );
}
