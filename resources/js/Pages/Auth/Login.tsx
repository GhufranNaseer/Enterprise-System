import { Head, useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Login() {
    const { props } = usePage<{ app?: { name?: string; logo_url?: string | null } }>();
    const appName = props.app?.name || 'ERP System';
    const logoUrl = props.app?.logo_url || null;
    const initials = appName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('') || 'ER';

    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/login', {
            onError: (errs) => {
                const msg = Object.values(errs)[0];
                if (msg) toast.error(msg);
            },
        });
    };

    return (
        <>
            <Head title="Sign In" />
            <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
                <div className="w-full max-w-sm space-y-6">
                    <div className="flex flex-col items-center text-center space-y-2">
                        {logoUrl ? (
                            <img
                                src={logoUrl}
                                alt={appName}
                                className="h-12 w-12 rounded-md border border-border bg-card object-contain p-1"
                            />
                        ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-bold tracking-tight">
                                {initials}
                            </div>
                        )}
                        <div className="space-y-0.5">
                            <h1 className="text-lg font-semibold tracking-tight text-foreground">
                                {appName}
                            </h1>
                            <p className="text-xs text-muted-foreground">
                                Sign in to continue to your workspace
                            </p>
                        </div>
                    </div>

                    <Card className="p-6">
                        <form onSubmit={submit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="login-email" required>
                                    Email Address
                                </Label>
                                <Input
                                    id="login-email"
                                    type="email"
                                    autoComplete="email"
                                    autoFocus
                                    placeholder="name@badarexpo.com"
                                    value={form.data.email}
                                    aria-invalid={Boolean(form.errors.email)}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="login-password" required>
                                    Password
                                </Label>
                                <Input
                                    id="login-password"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder="Enter your password"
                                    value={form.data.password}
                                    aria-invalid={Boolean(form.errors.password)}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                />
                            </div>

                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="login-remember"
                                    checked={form.data.remember}
                                    onCheckedChange={(checked) => form.setData('remember', Boolean(checked))}
                                />
                                <Label htmlFor="login-remember" className="font-normal text-muted-foreground cursor-pointer">
                                    Keep me signed in
                                </Label>
                            </div>

                            <Button type="submit" className="w-full" disabled={form.processing}>
                                {form.processing ? 'Signing in...' : 'Sign In'}
                            </Button>
                        </form>
                    </Card>

                    <p className="text-center text-[11px] text-muted-foreground">
                        © {new Date().getFullYear()} Badar Expo Solutions. All rights reserved.
                    </p>
                </div>
            </div>
        </>
    );
}
