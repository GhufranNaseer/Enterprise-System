import { Link, router } from '@inertiajs/react';
import { ExternalLink, Eye, KeyRound, MoreHorizontal, Pencil, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/erp/DataTable';
import { TablePagination } from '@/components/erp/TablePagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatInitials } from '@/lib/utils';
import type { EmployeeRow, EmployeesIndexProps } from '../types';

export function EmployeeDirectoryTable({
    employees,
    roles,
    perPage,
    authUserId,
    can,
    onQuickView,
    onEdit,
    onDeactivate,
    onPerPageChange,
}: {
    employees: EmployeesIndexProps['employees'];
    roles: EmployeesIndexProps['roles'];
    perPage: number;
    authUserId: number;
    can?: EmployeesIndexProps['can'];
    onQuickView: (row: EmployeeRow) => void;
    onEdit: (row: EmployeeRow) => void;
    onDeactivate: (row: EmployeeRow) => void;
    onPerPageChange: (n: number) => void;
}) {
    const columns: DataTableColumn<EmployeeRow>[] = [
        {
            id: 'employee_code',
            header: 'Emp ID',
            accessorKey: 'employee_code',
            sortable: true,
            cell: (row) => (
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{row.employee_code}</span>
            ),
        },
        {
            id: 'name',
            header: 'Employee',
            accessorKey: 'name',
            sortable: true,
            cell: (row) => (
                <div className="flex items-center gap-2.5">
                    <Avatar className="h-7 w-7 shrink-0">
                        {row.image_url && <AvatarImage src={row.image_url} alt={row.name} />}
                        <AvatarFallback>{formatInitials(row.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                        <Link
                            href={`/employees/${row.id}`}
                            className="font-medium text-foreground hover:text-primary cursor-pointer truncate block"
                        >
                            {row.name}
                        </Link>
                        <div className="text-[11px] text-muted-foreground truncate">{row.email || '—'}</div>
                    </div>
                </div>
            ),
        },
        {
            id: 'department',
            header: 'Department',
            accessorKey: 'department',
            sortable: true,
            hideable: true,
            cell: (row) => <span className="text-muted-foreground">{row.department}</span>,
        },
        {
            id: 'designation',
            header: 'Designation',
            accessorKey: 'designation',
            sortable: true,
            hideable: true,
            cell: (row) => <span className="text-muted-foreground">{row.designation}</span>,
        },
        {
            id: 'role',
            header: 'User Role',
            accessorKey: 'role_label',
            sortable: true,
            hideable: true,
            cell: (row) =>
                row.user_id !== 1 && (!can || can.change_role) ? (
                    <Select
                        value={row.role}
                        onValueChange={(newRole) => {
                            if (newRole === row.role) return;
                            router.patch(
                                `/employees/${row.id}/role`,
                                { role: newRole },
                                {
                                    preserveScroll: true,
                                    preserveState: true,
                                    onSuccess: () => toast.success(`${row.name}'s role updated.`),
                                    onError: () => toast.error('Failed to update role.'),
                                },
                            );
                        }}
                    >
                        <SelectTrigger className="h-7 w-[155px] text-[11px]">
                            <SelectValue>{row.role_label || row.role}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {roles.map((r) => (
                                <SelectItem key={r.id} value={r.name} className="text-[11px]">
                                    {r.display_name || r.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ) : (
                    <Badge variant="outline" className="text-[11px]">
                        {row.role_label || row.role}
                    </Badge>
                ),
        },
        {
            id: 'reporting_manager',
            header: 'Reports To',
            accessorKey: 'reporting_manager',
            sortable: true,
            hideable: true,
            cell: (row) =>
                row.reporting_manager && row.reporting_manager !== '—' ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <Avatar className="h-5 w-5 shrink-0">
                            {row.reporting_manager_image_url && (
                                <AvatarImage src={row.reporting_manager_image_url} alt={row.reporting_manager} />
                            )}
                            <AvatarFallback className="text-[9px]">{formatInitials(row.reporting_manager)}</AvatarFallback>
                        </Avatar>
                        <span className="truncate">{row.reporting_manager}</span>
                    </div>
                ) : (
                    <span className="text-muted-foreground">—</span>
                ),
        },
        {
            id: 'status',
            header: 'Status',
            accessorKey: 'status',
            sortable: true,
            cell: (row) => (
                <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>{row.status}</Badge>
            ),
        },
        {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            cell: (row) => {
                const canEditRow =
                    !can || can.edit_scope === 'all' || (can.edit_scope !== 'none' && row.user_id === authUserId);
                const canDeleteRow =
                    (!can || can.delete_scope === 'all') && row.status === 'active' && row.user_id !== authUserId;
                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.name}`}>
                                <MoreHorizontal />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                                <Link href={`/employees/${row.id}`}>
                                    <ExternalLink /> Full Profile
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => onQuickView(row)}>
                                <Eye /> Quick View
                            </DropdownMenuItem>
                            {(!can || can.manage_permissions) && (
                                <DropdownMenuItem asChild>
                                    <Link href={`/employees/${row.id}?tab=permissions`}>
                                        <KeyRound /> Permissions
                                    </Link>
                                </DropdownMenuItem>
                            )}
                            {canEditRow && (
                                <DropdownMenuItem onSelect={() => onEdit(row)}>
                                    <Pencil /> Edit
                                </DropdownMenuItem>
                            )}
                            {canDeleteRow && (
                                <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onSelect={() => onDeactivate(row)}
                                >
                                    <UserX /> Deactivate / Exit
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
        },
    ];

    return (
        <div className="space-y-3">
            <div className="hidden md:block">
                <DataTable data={employees.data} columns={columns} emptyText="No employees match your filter." />
            </div>

            <Card className="md:hidden divide-y divide-border overflow-hidden">
                {employees.data.map((row) => (
                    <div key={row.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <span className="font-mono text-[10px] text-muted-foreground">{row.employee_code}</span>
                                <Link
                                    href={`/employees/${row.id}`}
                                    className="block text-left text-xs font-semibold text-foreground hover:text-primary"
                                >
                                    {row.name}
                                </Link>
                                <p className="text-[11px] text-muted-foreground">
                                    {row.designation} · {row.department}
                                </p>
                            </div>
                            <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>{row.status}</Badge>
                        </div>
                    </div>
                ))}
            </Card>

            <Card className="overflow-hidden">
                <TablePagination
                    currentPage={employees.current_page}
                    lastPage={employees.last_page}
                    total={employees.total}
                    perPage={perPage}
                    prevPageUrl={employees.prev_page_url}
                    nextPageUrl={employees.next_page_url}
                    label="employees"
                    onPerPageChange={onPerPageChange}
                />
            </Card>
        </div>
    );
}
