<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use Database\Seeders\RbacSeeder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleController extends Controller
{
    public function index(): Response
    {
        $roles = Role::query()
            ->with('permissions:id,name')
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn (Role $r) => [
                'id' => $r->id,
                'name' => $r->name,
                'users_count' => $r->users_count,
                'permissions' => $r->permissions->pluck('name')->values()->all(),
                'is_protected' => in_array($r->name, ['admin', 'System Admin'], true),
            ]);

        return Inertia::render('System/Roles/Index', [
            'roles' => $roles,
            'catalog' => RbacSeeder::CATALOG,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:80|unique:roles,name',
        ]);

        Role::create(['name' => trim($validated['name']), 'guard_name' => 'web']);
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return back()->with('success', 'Role created.');
    }

    public function syncPermissions(Request $request, Role $role): RedirectResponse
    {
        $validated = $request->validate([
            'permissions' => 'array',
            'permissions.*' => 'string|exists:permissions,name',
        ]);

        $valid = Permission::whereIn('name', $validated['permissions'] ?? [])->pluck('name')->all();
        $role->syncPermissions($valid);
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return back()->with('success', "Permissions updated for {$role->name}.");
    }

    public function destroy(Role $role): RedirectResponse
    {
        if (in_array($role->name, ['admin', 'System Admin', 'employee', 'client'], true)) {
            return back()->withErrors(['role' => 'System roles cannot be deleted.']);
        }

        if ($role->users()->exists()) {
            return back()->withErrors(['role' => 'Cannot delete a role with assigned users.']);
        }

        $role->delete();
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        return back()->with('success', 'Role deleted.');
    }
}
