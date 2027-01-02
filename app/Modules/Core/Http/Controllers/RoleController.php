<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Models\RolePermissionScope;
use Database\Seeders\RbacSeeder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleController extends Controller
{
    public function index(Request $request): Response
    {
        if (PermissionScope::permission($request->user(), 'manage_role_permission_setting') !== 'all') {
            abort(403, 'You do not have permission to manage roles and permissions.');
        }

        $allPermsById = Permission::pluck('name', 'id')->all();

        // Count effective primary members per role (matching Worksuite/Badarexpo member count)
        $usersWithRoles = User::with('roles:id,name')->get();
        $effectiveCounts = [];
        foreach ($usersWithRoles as $u) {
            foreach ($u->roles as $ur) {
                if (strtolower($ur->name) === 'employee' && $u->roles->count() > 1) {
                    continue;
                }
                $effectiveCounts[$ur->id] = ($effectiveCounts[$ur->id] ?? 0) + 1;
            }
        }

        $roleScopeRows = RolePermissionScope::all()->groupBy('role_id');

        $roles = Role::query()
            ->withCount('users')
            ->orderBy('id')
            ->get()
            ->map(function (Role $r) use ($roleScopeRows, $allPermsById, $effectiveCounts) {
                $isAdmin = strtolower($r->name) === 'admin';
                $scopes = [];
                if ($isAdmin) {
                    foreach ($allPermsById as $pname) {
                        $scopes[$pname] = 'all';
                    }
                } else {
                    foreach ($roleScopeRows->get($r->id, collect()) as $row) {
                        $pname = $allPermsById[$row->permission_id] ?? null;
                        if ($pname) {
                            $scopes[$pname] = $row->scope;
                        }
                    }
                }

                $activeNames = array_keys(array_filter($scopes, fn ($s) => $s !== 'none'));

                return [
                    'id' => $r->id,
                    'name' => $r->name,
                    'display_name' => $r->display_name ?: ucwords(str_replace(['_', '-'], ' ', $r->name)),
                    'users_count' => $effectiveCounts[$r->id] ?? $r->users_count,
                    'total_assigned_users' => $r->users_count,
                    'permissions' => $activeNames,
                    'scopes' => $scopes,
                    'is_protected' => $isAdmin,
                    'is_system' => in_array($r->name, ['admin', 'employee', 'client'], true),
                ];
            });

        // Build canonical module catalog (standard 4 CRUD slots + custom "More" sub-permissions)
        $modules = PermissionScope::buildMatrix([]);

        $customUsers = User::where('customised_permissions', true)
            ->leftJoin('employees', 'employees.user_id', '=', 'users.id')
            ->orderBy('users.name')
            ->get(['users.id', 'users.name', 'users.email', 'employees.id as employee_id']);

        return Inertia::render('System/Roles/Index', [
            'roles' => $roles,
            'modules' => $modules,
            'catalog' => RbacSeeder::CATALOG,
            'customUsers' => $customUsers,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'manage_role_permission_setting') !== 'all') {
            abort(403);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:80|unique:roles,name',
            'display_name' => 'nullable|string|max:120',
            'import_from_role_id' => 'nullable|integer|exists:roles,id',
        ]);

        $name = trim($validated['name']);
        $displayName = trim((string) ($validated['display_name'] ?? '')) ?: ucwords(str_replace(['_', '-'], ' ', $name));

        DB::transaction(function () use ($name, $displayName, $validated) {
            $role = Role::create([
                'name' => $name,
                'guard_name' => 'web',
            ]);
            DB::table('roles')->where('id', $role->id)->update(['display_name' => $displayName]);

            $now = now();
            if (!empty($validated['import_from_role_id'])) {
                $sourceScopes = RolePermissionScope::where('role_id', $validated['import_from_role_id'])->get();
                $inserts = [];
                foreach ($sourceScopes as $ss) {
                    $inserts[] = [
                        'role_id' => $role->id,
                        'permission_id' => $ss->permission_id,
                        'scope' => $ss->scope,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                foreach (array_chunk($inserts, 300) as $chunk) {
                    DB::table('role_permission_scopes')->insert($chunk);
                }
            } else {
                $allPerms = Permission::pluck('id');
                $inserts = [];
                foreach ($allPerms as $pid) {
                    $inserts[] = [
                        'role_id' => $role->id,
                        'permission_id' => $pid,
                        'scope' => 'none',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                foreach (array_chunk($inserts, 300) as $chunk) {
                    DB::table('role_permission_scopes')->insert($chunk);
                }
            }
        });

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return back()->with('success', "Role '{$displayName}' created.");
    }

    public function syncPermissions(Request $request, Role $role): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'manage_role_permission_setting') !== 'all') {
            abort(403);
        }

        if (strtolower($role->name) === 'admin') {
            return back()->withErrors(['role' => 'Admin role permissions cannot be modified.']);
        }

        // Mode A: Single permission dropdown change (Badarexpo live-save style)
        if ($request->filled('permission_id') && $request->filled('scope')) {
            $validated = $request->validate([
                'permission_id' => 'required|integer|exists:permissions,id',
                'scope' => 'required|in:all,added,owned,both,none',
            ]);

            $perm = Permission::findOrFail($validated['permission_id']);
            $this->applyRolePermission($role, $perm, $validated['scope']);

            return back()->with('success', "Updated '{$perm->display_name}' for {$role->display_name}.");
        }

        // Mode B: Bulk scopes map { scopes: { perm_name: scope, ... } }
        if ($request->has('scopes') && is_array($request->input('scopes'))) {
            $validated = $request->validate([
                'scopes' => 'required|array',
                'scopes.*' => 'required|in:all,added,owned,both,none',
            ]);

            $permsByName = Permission::whereIn('name', array_keys($validated['scopes']))->get()->keyBy('name');

            DB::transaction(function () use ($role, $validated, $permsByName) {
                foreach ($validated['scopes'] as $permName => $scope) {
                    $perm = $permsByName->get($permName);
                    if ($perm) {
                        $this->applyRolePermission($role, $perm, $scope, false);
                    }
                }
            });

            app()[PermissionRegistrar::class]->forgetCachedPermissions();
            PermissionScope::flushCache();

            return back()->with('success', "Permissions updated for " . ($role->display_name ?: $role->name) . '.');
        }

        // Mode C: Legacy flat permissions array fallback
        $validated = $request->validate([
            'permissions' => 'array',
            'permissions.*' => 'string|max:120',
        ]);

        $names = $validated['permissions'] ?? [];
        foreach ($names as $name) {
            Permission::firstOrCreate([
                'name' => $name,
                'guard_name' => $role->guard_name ?: 'web',
            ]);
        }

        $role->syncPermissions($names);
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        PermissionScope::flushCache();

        return back()->with('success', "Permissions updated for {$role->name}.");
    }

    public function resetPermissions(Request $request, Role $role): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'manage_role_permission_setting') !== 'all') {
            abort(403);
        }

        if (strtolower($role->name) === 'admin') {
            return back()->withErrors(['role' => 'Admin role cannot be reset.']);
        }

        // Re-propagate all current role permissions to non-customised users of this role
        $role->load('users.roles');
        foreach ($role->users as $u) {
            if ($u->customised_permissions) {
                continue;
            }
            $effective = PermissionScope::effectiveRole($u);
            if ($effective && (int) $effective->id === (int) $role->id) {
                PermissionScope::resetUserToRoleDefaults($u);
            }
        }

        return back()->with('success', "Synced role defaults to all non-customised members of " . ($role->display_name ?: $role->name) . '.');
    }

    public function destroy(Request $request, Role $role): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'manage_role_permission_setting') !== 'all') {
            abort(403);
        }

        if (in_array(strtolower($role->name), ['admin', 'system admin', 'employee', 'client'], true)) {
            return back()->withErrors(['role' => 'System roles cannot be deleted.']);
        }

        if ($role->users()->exists()) {
            return back()->withErrors(['role' => 'Cannot delete a role with assigned users.']);
        }

        $role->delete();
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        PermissionScope::flushCache();

        return back()->with('success', 'Role deleted.');
    }

    private function applyRolePermission(Role $role, Permission $perm, string $scope, bool $flush = true): void
    {
        RolePermissionScope::updateOrCreate(
            [
                'role_id' => $role->id,
                'permission_id' => $perm->id,
            ],
            ['scope' => $scope]
        );

        if ($scope !== 'none') {
            DB::table('role_has_permissions')->updateOrInsert([
                'permission_id' => $perm->id,
                'role_id' => $role->id,
            ]);
        } else {
            DB::table('role_has_permissions')
                ->where('permission_id', $perm->id)
                ->where('role_id', $role->id)
                ->delete();
        }

        // Propagate to all users whose effective role is $role and customised_permissions == 0 (Badarexpo parity)
        $role->loadMissing('users.roles');
        foreach ($role->users as $roleUser) {
            if ($roleUser->customised_permissions) {
                continue;
            }
            $isOnlyEmployee = strtolower($role->name) === 'employee' && $roleUser->roles->count() === 1;
            $isHigherRole = strtolower($role->name) !== 'employee';

            if ($isOnlyEmployee || $isHigherRole) {
                PermissionScope::updateOrCreate(
                    [
                        'user_id' => $roleUser->id,
                        'permission_name' => $perm->name,
                    ],
                    [
                        'permission_id' => $perm->id,
                        'scope' => $scope,
                    ]
                );
            }
        }

        if ($flush) {
            app()[PermissionRegistrar::class]->forgetCachedPermissions();
            PermissionScope::flushCache();
        }
    }
}
