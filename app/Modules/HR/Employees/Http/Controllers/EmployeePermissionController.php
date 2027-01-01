<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Services\EmployeeDirectoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;

class EmployeePermissionController extends Controller
{
    public function __construct(private readonly EmployeeDirectoryService $directory) {}

    public function index(Request $request, Employee $employee): JsonResponse
    {
        $this->authorizeManagePermissions($request);

        $user = $employee->user;
        $effectiveRole = $user ? PermissionScope::effectiveRole($user) : null;
        $currentScopes = $user ? PermissionScope::allScopesFor($user) : [];

        return response()->json([
            'is_admin' => $user ? PermissionScope::isSuperAdmin($user) : false,
            'customised_permissions' => (bool) ($user?->customised_permissions ?? false),
            'role' => $effectiveRole?->name ?? 'employee',
            'role_label' => $effectiveRole?->display_name ?? 'Employee',
            'modules' => PermissionScope::buildMatrix($currentScopes),
        ]);
    }

    public function update(Request $request, Employee $employee): RedirectResponse
    {
        $this->authorizeManagePermissions($request);

        $user = $employee->user;
        if (!$user) {
            return back()->withErrors(['user' => 'Employee has no linked user account.']);
        }
        if (PermissionScope::isSuperAdmin($user)) {
            return back()->withErrors(['role' => 'Admin permissions cannot be modified.']);
        }

        if ($request->filled('permission_id') && $request->filled('scope')) {
            $validated = $request->validate([
                'permission_id' => ['required', 'integer', 'exists:permissions,id'],
                'scope' => ['required', 'in:all,added,owned,both,none'],
            ]);

            $perm = Permission::findOrFail($validated['permission_id']);
            PermissionScope::updateOrCreate(
                ['user_id' => $user->id, 'permission_name' => $perm->name],
                ['permission_id' => $perm->id, 'scope' => $validated['scope']]
            );

            $user->forceFill(['customised_permissions' => true])->save();
            PermissionScope::flushCache($user->id);

            return back()->with('success', "Updated '{$perm->display_name}' for {$user->name}.");
        }

        $validated = $request->validate([
            'scopes' => ['required', 'array'],
            'scopes.*' => ['required', 'in:all,added,owned,both,none'],
        ]);

        $permsByName = Permission::whereIn('name', array_keys($validated['scopes']))->get()->keyBy('name');

        DB::transaction(function () use ($user, $validated, $permsByName) {
            foreach ($validated['scopes'] as $permName => $scope) {
                $perm = $permsByName->get($permName);
                PermissionScope::updateOrCreate(
                    ['user_id' => $user->id, 'permission_name' => $permName],
                    ['permission_id' => $perm?->id, 'scope' => $scope]
                );
            }
            $user->forceFill(['customised_permissions' => true])->save();
        });

        PermissionScope::flushCache($user->id);

        return back()->with('success', 'Employee permissions updated.');
    }

    public function reset(Request $request, Employee $employee): RedirectResponse
    {
        $this->authorizeManagePermissions($request);

        if ($employee->user && !PermissionScope::isSuperAdmin($employee->user)) {
            PermissionScope::resetUserToRoleDefaults($employee->user);
        }

        return back()->with('success', 'Permissions reset to role defaults.');
    }

    public function updateRole(Request $request, Employee $employee): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'change_employee_role') !== 'all') {
            abort(403, 'You do not have permission to change employee roles.');
        }

        $validated = $request->validate([
            'role' => ['required', 'exists:roles,name'],
        ]);

        if ($employee->user) {
            $this->directory->assignWorksuiteRole($employee->user, $validated['role']);
        }

        return back()->with('success', "Role updated to {$validated['role']}.");
    }

    private function authorizeManagePermissions(Request $request): void
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_role_permission_setting') !== 'all') {
            abort(403);
        }
    }
}
