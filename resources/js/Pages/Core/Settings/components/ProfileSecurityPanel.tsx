import { useForm } from '@inertiajs/react';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { ProfileUserData } from '../types';

export function ProfileSecurityPanel({ profileUser }: { profileUser: ProfileUserData }) {
    const profileForm = useForm({
        name: profileUser.name,
        email: profileUser.email,
        mobile: profileUser.mobile || '',
        locale: profileUser.locale || 'en',
        email_notifications: profileUser.email_notifications,
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submitProfile = (e: React.FormEvent) => {
        e.preventDefault();
        profileForm.post('/settings/profile', {
            preserveScroll: true,
            onSuccess: () => toast.success('Profile updated.'),
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update profile.'),
        });
    };

    const submitPassword = (e: React.FormEvent) => {
        e.preventDefault();
        passwordForm.post('/settings/password', {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                toast.success('Password updated successfully.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update password.'),
        });
    };

    return (
        <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
                <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                    <UserCheck className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold">My Profile Settings</h3>
                        <p className="text-xs text-muted-foreground">Update your account name, email, mobile, and notification preferences.</p>
                    </div>
                </div>
                <form onSubmit={submitProfile} className="space-y-3.5">
                    <div>
                        <Label className="text-xs">Full Name *</Label>
                        <Input value={profileForm.data.name} onChange={(e) => profileForm.setData('name', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Email Address *</Label>
                        <Input type="email" value={profileForm.data.email} onChange={(e) => profileForm.setData('email', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div>
                        <Label className="text-xs">Mobile</Label>
                        <Input value={profileForm.data.mobile} onChange={(e) => profileForm.setData('mobile', e.target.value)} className="mt-1 h-9 text-xs" />
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-border p-3">
                        <div>
                            <p className="text-xs font-medium">Email Notifications</p>
                            <p className="text-[11px] text-muted-foreground">Receive leave, shift, and announcement emails.</p>
                        </div>
                        <Switch
                            checked={profileForm.data.email_notifications}
                            onCheckedChange={(v) => profileForm.setData('email_notifications', v)}
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <Button type="submit" size="sm" disabled={profileForm.processing}>
                            <Save className="mr-1.5 h-3.5 w-3.5" />
                            Save Profile
                        </Button>
                    </div>
                </form>
            </Card>

            <Card className="p-5">
                <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                    <KeyRound className="h-4 w-4 text-primary" />
                    <div>
                        <h3 className="text-sm font-semibold">Security & Password</h3>
                        <p className="text-xs text-muted-foreground">Change your account password (minimum 8 characters).</p>
                    </div>
                </div>
                <form onSubmit={submitPassword} className="space-y-3.5">
                    <div>
                        <Label className="text-xs">Current Password *</Label>
                        <Input
                            type="password"
                            value={passwordForm.data.current_password}
                            onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                            className="mt-1 h-9 text-xs"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">New Password *</Label>
                        <Input
                            type="password"
                            value={passwordForm.data.password}
                            onChange={(e) => passwordForm.setData('password', e.target.value)}
                            className="mt-1 h-9 text-xs"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Confirm New Password *</Label>
                        <Input
                            type="password"
                            value={passwordForm.data.password_confirmation}
                            onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                            className="mt-1 h-9 text-xs"
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <Button type="submit" size="sm" disabled={passwordForm.processing}>
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                            Update Password
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
