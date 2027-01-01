import { router, useForm } from '@inertiajs/react';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { ConfirmDialog } from '@/components/erp/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { BusinessAddressItem } from '../types';

export function BusinessAddressesPanel({ addresses }: { addresses: BusinessAddressItem[] }) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editing, setEditing] = useState<BusinessAddressItem | null>(null);
    const [deleting, setDeleting] = useState<BusinessAddressItem | null>(null);

    const form = useForm({
        location: '',
        address: '',
        tax_name: '',
        tax_number: '',
        latitude: '',
        longitude: '',
        is_default: false,
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            location: '',
            address: '',
            tax_name: '',
            tax_number: '',
            latitude: '',
            longitude: '',
            is_default: addresses.length === 0,
        });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const openEdit = (item: BusinessAddressItem) => {
        setEditing(item);
        form.setData({
            location: item.location,
            address: item.address,
            tax_name: item.tax_name ?? '',
            tax_number: item.tax_number ?? '',
            latitude: item.latitude !== null ? String(item.latitude) : '',
            longitude: item.longitude !== null ? String(item.longitude) : '',
            is_default: item.is_default,
        });
        form.clearErrors();
        setDrawerOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/settings/business-addresses/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Business address updated.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to update address.'),
            });
        } else {
            form.post('/settings/business-addresses', {
                preserveScroll: true,
                onSuccess: () => {
                    setDrawerOpen(false);
                    toast.success('Business address added.');
                },
                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to add address.'),
            });
        }
    };

    return (
        <div className="space-y-4">
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                    <h3 className="text-sm font-semibold">Company Business Addresses & Geo-Fence Coordinates</h3>
                    <p className="text-xs text-muted-foreground">
                        Office latitude & longitude coordinates are used by Attendance Geo-Fence Radius enforcement during employee self clock-in.
                    </p>
                </div>
                <Button size="sm" onClick={openCreate}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Add Address
                </Button>
            </Card>

            <Card className="overflow-hidden">
                <div className="overflow-x-auto" role="region" aria-label="Business Addresses" tabIndex={0}>
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                                <th className="px-4 py-2.5">Location</th>
                                <th className="px-4 py-2.5">Address</th>
                                <th className="px-4 py-2.5">Coordinates (Lat, Lng)</th>
                                <th className="px-4 py-2.5">Tax Info</th>
                                <th className="px-4 py-2.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {addresses.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                                        No business addresses configured yet.
                                    </td>
                                </tr>
                            ) : (
                                addresses.map((a) => (
                                    <tr key={a.id} className="hover:bg-muted/20">
                                        <td className="px-4 py-2.5 font-medium">
                                            <div className="flex items-center gap-2">
                                                <MapPin className="h-3.5 w-3.5 text-primary" />
                                                <span>{a.location}</span>
                                                {a.is_default && (
                                                    <Badge variant="secondary" className="text-[10px]">
                                                        Default
                                                    </Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td className="max-w-xs truncate px-4 py-2.5 text-muted-foreground" title={a.address}>
                                            {a.address}
                                        </td>
                                        <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                                            {a.latitude !== null && a.longitude !== null ? `${a.latitude}, ${a.longitude}` : 'Not set'}
                                        </td>
                                        <td className="px-4 py-2.5 text-muted-foreground">
                                            {a.tax_name || a.tax_number ? `${a.tax_name ?? ''} ${a.tax_number ?? ''}`.trim() : '—'}
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <div className="flex justify-end gap-1">
                                                {!a.is_default && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7"
                                                        title="Set as Default"
                                                        onClick={() =>
                                                            router.post(`/settings/business-addresses/${a.id}/default`, {}, {
                                                                preserveScroll: true,
                                                                onSuccess: () => toast.success('Default address updated.'),
                                                            })
                                                        }
                                                    >
                                                        <Star className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(a)}>
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </Button>
                                                {!a.is_default && (
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7 text-destructive"
                                                        onClick={() => setDeleting(a)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <ActionDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                title={editing ? `Edit ${editing.location}` : 'Add Business Address'}
                description="Configure office location and GPS coordinates for attendance geo-fencing."
            >
                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <Label className="text-xs">Location Name *</Label>
                        <Input
                            value={form.data.location}
                            onChange={(e) => form.setData('location', e.target.value)}
                            placeholder="e.g. Karachi Head Office"
                            className="mt-1 h-9 text-xs"
                        />
                    </div>
                    <div>
                        <Label className="text-xs">Full Address *</Label>
                        <Textarea
                            rows={2}
                            value={form.data.address}
                            onChange={(e) => form.setData('address', e.target.value)}
                            placeholder="Street, Area, City"
                            className="mt-1 text-xs"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label className="text-xs">Latitude</Label>
                            <Input
                                type="number"
                                step="any"
                                value={form.data.latitude}
                                onChange={(e) => form.setData('latitude', e.target.value)}
                                placeholder="24.8607"
                                className="mt-1 h-9 text-xs"
                            />
                        </div>
                        <div>
                            <Label className="text-xs">Longitude</Label>
                            <Input
                                type="number"
                                step="any"
                                value={form.data.longitude}
                                onChange={(e) => form.setData('longitude', e.target.value)}
                                placeholder="67.0011"
                                className="mt-1 h-9 text-xs"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label className="text-xs">Tax Name</Label>
                            <Input
                                value={form.data.tax_name}
                                onChange={(e) => form.setData('tax_name', e.target.value)}
                                placeholder="NTN / GST"
                                className="mt-1 h-9 text-xs"
                            />
                        </div>
                        <div>
                            <Label className="text-xs">Tax Number</Label>
                            <Input
                                value={form.data.tax_number}
                                onChange={(e) => form.setData('tax_number', e.target.value)}
                                placeholder="1234567-8"
                                className="mt-1 h-9 text-xs"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={form.processing}>
                            {editing ? 'Update Address' : 'Save Address'}
                        </Button>
                    </div>
                </form>
            </ActionDrawer>

            <ConfirmDialog
                open={Boolean(deleting)}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete "${deleting?.location ?? ''}"?`}
                description="This office location will no longer be used for attendance geo-fence checks."
                confirmLabel="Delete"
                variant="destructive"
                onConfirm={() => {
                    if (!deleting) return;
                    router.delete(`/settings/business-addresses/${deleting.id}`, {
                        preserveScroll: true,
                        onSuccess: () => {
                            toast.info('Business address removed.');
                            setDeleting(null);
                        },
                    });
                }}
            />
        </div>
    );
}
