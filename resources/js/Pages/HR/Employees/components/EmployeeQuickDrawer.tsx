import { Link, router } from '@inertiajs/react';
import { AlertTriangle, ExternalLink, Pencil, RotateCcw, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { EmployeeLeaveQuotasPanel } from '@/components/erp/EmployeeLeaveQuotasPanel';
import {
    PermissionMatrixTable,
    type PermissionModuleRow,
    type PermissionSlotItem,
    type ScopeValue,
} from '@/components/erp/PermissionMatrixTable';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatInitials } from '@/lib/utils';
import type { EmployeeRow, QuickProfilePayload } from '../types';
import { EmployeeContactsPanel } from './EmployeeContactsPanel';
import { EmployeeDocumentsPanel } from './EmployeeDocumentsPanel';

export function EmployeeQuickDrawer({
    row,
    onClose,
    onEdit,
    canManagePermissions,
    canUpdateQuotas,
}: {
    row: EmployeeRow | null;
    onClose: () => void;
    onEdit: (row: EmployeeRow) => void;
    canManagePermissions: boolean;
    canUpdateQuotas: boolean;
}) {
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileData, setProfileData] = useState<QuickProfilePayload | null>(null);

    const loadProfile = (emp: EmployeeRow) => {
        setProfileLoading(true);
        fetch(`/employees/${emp.id}/profile`)
            .then((r) => r.json())
            .then((d) => setProfileData(d))
            .catch(() => setProfileData(null))
            .finally(() => setProfileLoading(false));
    };

    useEffect(() => {
        if (row) {
            loadProfile(row);
        } else {
            setProfileData(null);
        }
    }, [row]);

    return (
        <ActionDrawer
            open={Boolean(row)}
            onOpenChange={(o) => !o && onClose()}
            size="lg"
            title={row?.name ?? 'Employee Profile'}
            description={row ? `${row.employee_code} · ${row.designation}` : undefined}
            badge={row ? <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>{row.status}</Badge> : null}
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        Close
                    </Button>
                    {row && (
                        <Button
                            onClick={() => {
                                const r = row;
                                onClose();
                                onEdit(r);
                            }}
                        >
                            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit Employee
                        </Button>
                    )}
                </>
            }
        >
            {row && (
                <div className="space-y-4">
                    <div className="flex items-center gap-4 rounded-md border border-border bg-card p-4">
                        <Avatar className="h-14 w-14 shrink-0">
                            {row.image_url && <AvatarImage src={row.image_url} alt={row.name} />}
                            <AvatarFallback className="text-sm font-semibold">{formatInitials(row.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-semibold text-foreground truncate">{row.name}</h4>
                                <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>{row.status}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                {row.designation} · {row.department}
                            </p>
                            <p className="text-[11px] font-mono text-muted-foreground">
                                {row.employee_code}
                                {row.email ? ` · ${row.email}` : ''}
                            </p>
                        </div>
                    </div>

                    <Tabs defaultValue="profile" className="w-full min-w-0">
                        <TabsList aria-label="Employee profile sections" className="w-full justify-start">
                            <TabsTrigger value="profile">Profile</TabsTrigger>
                            <TabsTrigger value="documents">
                                Documents{profileData ? ` (${profileData.documents.length})` : ''}
                            </TabsTrigger>
                            <TabsTrigger value="contacts">
                                Contacts{profileData ? ` (${profileData.contacts.length})` : ''}
                            </TabsTrigger>
                            <TabsTrigger value="quotas">
                                Leaves Quota{profileData ? ` (${profileData.quotas.length})` : ''}
                            </TabsTrigger>
                            {canManagePermissions && <TabsTrigger value="permissions">Permissions</TabsTrigger>}
                        </TabsList>

                        <TabsContent value="profile" className="space-y-3 pt-2">
                            <Card className="divide-y divide-border">
                                {[
                                    ['Employee ID', row.employee_code],
                                    ['Email', row.email || '—'],
                                    ['Mobile', row.mobile ? `+${row.country_phonecode ?? ''} ${row.mobile}` : '—'],
                                    ['Department', row.department],
                                    ['Designation', row.designation],
                                    ['Reporting Manager', row.reporting_manager],
                                    ['Role', row.role_label || row.role],
                                    ['Joining Date', row.joining_date || '—'],
                                    ['Probation End', row.probation_end_date || '—'],
                                    ['Notice Period', row.notice_period_start_date ? `${row.notice_period_start_date} → ${row.notice_period_end_date || '…'}` : '—'],
                                    ['Exit Date', row.last_date || '—'],
                                    ['CNIC / Passport', row.cnic_passport || '—'],
                                ].map(([k, v]) => (
                                    <div key={k} className="flex justify-between gap-4 px-4 py-2 text-xs">
                                        <span className="text-muted-foreground">{k}</span>
                                        <span className="font-medium text-right">{v}</span>
                                    </div>
                                ))}
                            </Card>
                        </TabsContent>

                        <TabsContent value="documents" className="pt-2">
                            {profileLoading ? (
                                <p className="text-xs text-muted-foreground">Loading documents...</p>
                            ) : (
                                <EmployeeDocumentsPanel
                                    employeeId={row.id}
                                    documents={profileData?.documents ?? []}
                                    canAdd
                                    canEdit
                                    canDelete
                                    compact
                                    onChanged={() => loadProfile(row)}
                                />
                            )}
                        </TabsContent>

                        <TabsContent value="contacts" className="pt-2">
                            <EmployeeContactsPanel
                                employeeId={row.id}
                                contacts={profileData?.contacts ?? []}
                                canManage
                                onChanged={() => loadProfile(row)}
                            />
                        </TabsContent>

                        <TabsContent value="quotas" className="pt-2">
                            <EmployeeLeaveQuotasPanel
                                employeeId={row.id}
                                quotas={profileData?.quotas ?? []}
                                canUpdate={Boolean(profileData?.can_update_quotas ?? canUpdateQuotas)}
                                compact
                                onUpdated={() => loadProfile(row)}
                            />
                        </TabsContent>

                        {canManagePermissions && (
                            <TabsContent value="permissions" className="pt-2">
                                <QuickPermissionsTab employeeId={row.id} />
                            </TabsContent>
                        )}
                    </Tabs>
                </div>
            )}
        </ActionDrawer>
    );
}

function QuickPermissionsTab({ employeeId }: { employeeId: number }) {
    const [modules, setModules] = useState<PermissionModuleRow[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);
    const [customised, setCustomised] = useState(false);
    const [roleLabel, setRoleLabel] = useState('Employee');
    const [loading, setLoading] = useState(true);
    const [savingPermId, setSavingPermId] = useState<number | null>(null);

    const fetchPermissions = () => {
        setLoading(true);
        fetch(`/employees/${employeeId}/permissions`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then((d) => {
                setModules(d.modules ?? []);
                setIsAdmin(Boolean(d.is_admin));
                setCustomised(Boolean(d.customised_permissions));
                setRoleLabel(d.role_label ?? 'Employee');
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchPermissions();
    }, [employeeId]);

    const handleScopeChange = (perm: PermissionSlotItem, newScope: ScopeValue) => {
        setSavingPermId(perm.id);
        router.post(
            `/employees/${employeeId}/permissions`,
            { permission_id: perm.id, scope: newScope },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Updated "${perm.display_name}" to ${newScope.toUpperCase()}.`);
                    fetchPermissions();
                },
                onFinish: () => setSavingPermId(null),
            },
        );
    };

    if (loading) return <p className="text-xs text-muted-foreground">Loading permissions...</p>;

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                    Role: <strong className="text-foreground">{roleLabel}</strong>
                </span>
                <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                    <Link href={`/employees/${employeeId}?tab=permissions`}>
                        <ExternalLink className="mr-1.5 h-3 w-3" /> Open Full Matrix
                    </Link>
                </Button>
            </div>
            {customised && !isAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                    <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" /> Custom overrides active
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs bg-background"
                        onClick={() =>
                            router.post(`/employees/${employeeId}/permissions/reset`, {}, {
                                preserveScroll: true,
                                onSuccess: () => {
                                    toast.success('Reset to role defaults.');
                                    fetchPermissions();
                                },
                            })
                        }
                    >
                        <RotateCcw className="mr-1 h-3 w-3" /> Reset
                    </Button>
                </div>
            )}
            {isAdmin ? (
                <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>Admin permissions cannot be changed.</span>
                </div>
            ) : (
                <PermissionMatrixTable modules={modules} savingPermId={savingPermId} compact onChangeScope={handleScopeChange} />
            )}
        </div>
    );
}
