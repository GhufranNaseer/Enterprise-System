import { Link, router } from '@inertiajs/react';
import { ExternalLink, Eye, KeyRound, MoreHorizontal, Pencil, UserX } from 'lucide-react';
import { toast } from 'sonner';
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
    authUserId?: number;
    can?: EmployeesIndexProps['can'];
    onQuickView: (row: EmployeeRow) => void;
    onEdit: (row: EmployeeRow) => void;
    onDeactivate: (row: EmployeeRow) => void;
    onPerPageChange: (size: number) => void;
}) {
    return (
        <Card className="overflow-hidden">
            <div className="hidden md:block overflow-x-auto" role="region" aria-label="Employee Directory" tabIndex={0}>
                <table className="w-full text-xs">
                    <caption className="sr-only">Company employee directory</caption>
                    <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-[11px] font-medium text-muted-foreground">
                            <th scope="col" className="px-4 py-2.5">Emp ID</th>
                            <th scope="col" className="px-4 py-2.5">Employee</th>
                            <th scope="col" className="px-4 py-2.5">Department</th>
                            <th scope="col" className="px-4 py-2.5">Designation</th>
                            <th scope="col" className="px-4 py-2.5">User Role</th>
                            <th scope="col" className="px-4 py-2.5">Reports To</th>
                            <th scope="col" className="px-4 py-2.5">Status</th>
                            <th scope="col" className="px-4 py-2.5 text-right w-14">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {employees.data.map((row) => {
                            const canEditRow =
                                !can ||
                                can.edit_scope === 'all' ||
                                (can.edit_scope !== 'none' && row.user_id === authUserId);
                            const canDeleteRow =
                                (!can || can.delete_scope === 'all') &&
                                row.status === 'active' &&
                                row.user_id !== authUserId;

                            return (
                                <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                                        {row.employee_code}
                                    </td>
                                    <td className="px-4 py-2.5">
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
                                    </td>
                                    <td className="px-4 py-2.5 text-muted-foreground">{row.department}</td>
                                    <td className="px-4 py-2.5 text-muted-foreground">{row.designation}</td>
                                    <td className="px-4 py-2.5">
                                        {row.user_id !== 1 && (!can || can.change_role) ? (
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
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 text-muted-foreground">
                                        {row.reporting_manager && row.reporting_manager !== '—' ? (
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6 shrink-0">
                                                    {row.reporting_manager_image_url && (
                                                        <AvatarImage src={row.reporting_manager_image_url} alt={row.reporting_manager} />
                                                    )}
                                                    <AvatarFallback className="text-[9px]">
                                                        {formatInitials(row.reporting_manager)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="truncate">{row.reporting_manager}</span>
                                            </div>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <Badge variant={row.status === 'active' ? 'success' : 'secondary'}>
                                            {row.status}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-2.5 text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon-sm">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem asChild>
                                                    <Link href={`/employees/${row.id}`}>
                                                        <ExternalLink /> Full Profile Page
                                                    </Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onSelect={() => onQuickView(row)}>
                                                    <Eye /> Quick View
                                                </DropdownMenuItem>
                                                {(!can || can.manage_permissions) && (
                                                    <DropdownMenuItem asChild>
                                                        <Link href={`/employees/${row.id}?tab=permissions`}>
                                                            <KeyRound /> Manage Permissions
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
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="md:hidden divide-y divide-border">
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
            </div>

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
    );
}
