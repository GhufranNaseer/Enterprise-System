<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RbacSeeder extends Seeder
{
    public const CATALOG = [
        'employees' => ['view', 'create', 'edit', 'delete', 'export', 'manage_roles'],
        'departments' => ['view', 'create', 'edit', 'delete'],
        'designations' => ['view', 'create', 'edit', 'delete'],
        'attendance' => ['view', 'create', 'edit', 'export'],
        'leaves' => ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        'shifts' => ['view', 'create', 'edit', 'delete'],
        'holidays' => ['view', 'create', 'edit', 'delete'],
        'roles' => ['view', 'create', 'edit', 'delete'],
        'settings' => ['view', 'edit'],
    ];

    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $allPerms = [];
        foreach (self::CATALOG as $module => $actions) {
            foreach ($actions as $action) {
                $name = "{$module}.{$action}";
                Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
                $allPerms[] = $name;
            }
        }

        // Full access for admin & System Admin
        foreach (['admin', 'System Admin'] as $superRole) {
            $role = Role::firstOrCreate(['name' => $superRole, 'guard_name' => 'web']);
            $role->syncPermissions($allPerms);
        }

        // Human Resource role: full HR suite
        $hrRole = Role::firstOrCreate(['name' => 'human-resource', 'guard_name' => 'web']);
        $hrRole->syncPermissions(array_values(array_filter(
            $allPerms,
            fn (string $p) => !str_starts_with($p, 'roles.') && !str_starts_with($p, 'settings.')
        )));

        // Employee baseline role
        $empRole = Role::firstOrCreate(['name' => 'employee', 'guard_name' => 'web']);
        $empRole->syncPermissions([
            'employees.view',
            'attendance.view',
            'leaves.view',
            'leaves.create',
            'holidays.view',
            'shifts.view',
        ]);

        // Manager / Lead roles can also approve leaves
        foreach (['Project Manager', 'Project Task Heads', 'operation'] as $mgrRole) {
            $role = Role::firstOrCreate(['name' => $mgrRole, 'guard_name' => 'web']);
            $role->givePermissionTo(['employees.view', 'attendance.view', 'leaves.view', 'leaves.create', 'leaves.approve', 'holidays.view', 'shifts.view']);
        }
    }
}
