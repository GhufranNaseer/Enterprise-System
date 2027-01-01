import { router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EmployeeContactItem } from '../types';

export function EmployeeContactsPanel({
    employeeId,
    contacts,
    canManage,
    onChanged,
}: {
    employeeId: number;
    contacts: EmployeeContactItem[];
    canManage: boolean;
    onChanged?: () => void;
}) {
    const [editing, setEditing] = useState<EmployeeContactItem | null>(null);
    const form = useForm({
        name: '',
        relationship: '',
        mobile: '',
        email: '',
        address: '',
    });

    const editForm = useForm({
        name: '',
        relationship: '',
        mobile: '',
        email: '',
        address: '',
    });

    const openEdit = (c: EmployeeContactItem) => {
        setEditing(c);
        editForm.setData({
            name: c.name,
            relationship: c.relationship ?? '',
            mobile: c.mobile ?? '',
            email: c.email ?? '',
            address: c.address ?? '',
        });
    };

    return (
        <div className="space-y-3.5">
            {canManage && (
                <Card className="p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(`/employees/${employeeId}/contacts`, {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset();
                                    toast.success('Emergency contact added.');
                                    onChanged?.();
                                },
                                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to add contact.'),
                            });
                        }}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
                    >
                        <div className="space-y-1">
                            <Label required>Name</Label>
                            <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="Contact name" />
                        </div>
                        <div className="space-y-1">
                            <Label required>Relationship</Label>
                            <Input value={form.data.relationship} onChange={(e) => form.setData('relationship', e.target.value)} placeholder="Father / Spouse" />
                        </div>
                        <div className="space-y-1">
                            <Label required>Mobile</Label>
                            <Input
                                inputMode="numeric"
                                value={form.data.mobile}
                                onChange={(e) => form.setData('mobile', e.target.value.replace(/\D/g, ''))}
                                placeholder="03001234567"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Email</Label>
                            <Input value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} placeholder="Optional" />
                        </div>
                        <Button type="submit" size="sm" disabled={form.processing}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Contact
                        </Button>
                    </form>
                </Card>
            )}

            <Card className="divide-y divide-border">
                {contacts.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted-foreground">No emergency contacts added.</p>
                ) : (
                    contacts.map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                            <div>
                                <div className="font-medium text-foreground">
                                    {c.name} <span className="text-muted-foreground">({c.relationship})</span>
                                </div>
                                <div className="text-[11px] text-muted-foreground tabular-nums">
                                    {c.mobile}
                                    {c.email ? ` · ${c.email}` : ''}
                                </div>
                            </div>
                            {canManage && (
                                <div className="flex items-center gap-1">
                                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => openEdit(c)}>
                                        <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() =>
                                            router.delete(`/employees/${employeeId}/contacts/${c.id}`, {
                                                preserveScroll: true,
                                                onSuccess: () => {
                                                    toast.success('Contact removed.');
                                                    onChanged?.();
                                                },
                                            })
                                        }
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </Card>

            <ActionDrawer
                open={Boolean(editing)}
                onOpenChange={(o) => !o && setEditing(null)}
                size="sm"
                title="Edit Emergency Contact"
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={editForm.processing}
                            onClick={() => {
                                if (!editing) return;
                                editForm.put(`/employees/${employeeId}/contacts/${editing.id}`, {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setEditing(null);
                                        toast.success('Contact updated.');
                                        onChanged?.();
                                    },
                                });
                            }}
                        >
                            Save
                        </Button>
                    </>
                }
            >
                <div className="space-y-3">
                    <div className="space-y-1.5">
                        <Label required>Name</Label>
                        <Input value={editForm.data.name} onChange={(e) => editForm.setData('name', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Relationship</Label>
                        <Input value={editForm.data.relationship} onChange={(e) => editForm.setData('relationship', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label required>Mobile</Label>
                        <Input
                            inputMode="numeric"
                            value={editForm.data.mobile}
                            onChange={(e) => editForm.setData('mobile', e.target.value.replace(/\D/g, ''))}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Email</Label>
                        <Input value={editForm.data.email} onChange={(e) => editForm.setData('email', e.target.value)} />
                    </div>
                </div>
            </ActionDrawer>
        </div>
    );
}
