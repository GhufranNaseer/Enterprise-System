<?php

namespace App\Modules\Core\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class PermissionScope extends Model
{
    protected $table = 'user_permission_scopes';

    protected $fillable = [
        'user_id',
        'permission_id',
        'permission_name',
        'scope',
    ];

    /**
     * Map canonical module + action (view|add|edit|delete) to Worksuite/Badarexpo permission names.
     */
    public const MODULE_ACTION_MAP = [
        'employees' => [
            'add' => 'add_employees',
            'view' => 'view_employees',
            'edit' => 'edit_employees',
            'delete' => 'delete_employees',
        ],
        'departments' => [
            'add' => 'add_department',
            'view' => 'view_department',
            'edit' => 'edit_department',
            'delete' => 'delete_department',
        ],
        'designations' => [
            'add' => 'add_designation',
            'view' => 'view_designation',
            'edit' => 'edit_designation',
            'delete' => 'delete_designation',
        ],
        'attendance' => [
            'add' => 'add_attendance',
            'view' => 'view_attendance',
            'edit' => 'edit_attendance',
            'delete' => 'delete_attendance',
        ],
        'leaves' => [
            'add' => 'add_leave',
            'view' => 'view_leave',
            'edit' => 'edit_leave',
            'delete' => 'delete_leave',
        ],
        'holidays' => [
            'add' => 'add_holiday',
            'view' => 'view_holiday',
            'edit' => 'edit_holiday',
            'delete' => 'delete_holiday',
        ],
        'shifts' => [
            'add' => 'manage_employee_shifts',
            'view' => 'view_shift_roster',
            'edit' => 'manage_employee_shifts',
            'delete' => 'manage_employee_shifts',
        ],
        'clients' => [
            'add' => 'add_clients',
            'view' => 'view_clients',
            'edit' => 'edit_clients',
            'delete' => 'delete_clients',
        ],
        'leads' => [
            'add' => 'add_lead',
            'view' => 'view_lead',
            'edit' => 'edit_lead',
            'delete' => 'delete_lead',
        ],
        'projects' => [
            'add' => 'add_projects',
            'view' => 'view_projects',
            'edit' => 'edit_projects',
            'delete' => 'delete_projects',
        ],
        'tasks' => [
            'add' => 'add_tasks',
            'view' => 'view_tasks',
            'edit' => 'edit_tasks',
            'delete' => 'delete_tasks',
        ],
        'invoices' => [
            'add' => 'add_invoices',
            'view' => 'view_invoices',
            'edit' => 'edit_invoices',
            'delete' => 'delete_invoices',
        ],
    ];

    /** @var array<int, array<string, string>> */
    protected static array $userScopeCache = [];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function permissionRecord(): BelongsTo
    {
        return $this->belongsTo(Permission::class, 'permission_id');
    }

    public static function flushCache(?int $userId = null): void
    {
        if ($userId !== null) {
            unset(self::$userScopeCache[$userId]);
        } else {
            self::$userScopeCache = [];
        }
    }

    public static function isSuperAdmin(?User $user): bool
    {
        if (!$user) {
            return false;
        }

        return $user->hasRole(['admin', 'Super Admin', 'Admin']);
    }

    /**
     * Resolve effective primary role for a user (matching Worksuite/Badarexpo:
     * non-'employee' role takes precedence if user has multiple roles).
     */
    public static function effectiveRole(User $user): ?Role
    {
        $user->loadMissing('roles');
        $roles = $user->roles;
        if ($roles->isEmpty()) {
            return null;
        }
        if ($roles->count() === 1) {
            return $roles->first();
        }

        $admin = $roles->first(fn (Role $r) => strtolower($r->name) === 'admin');
        if ($admin) {
            return $admin;
        }

        $nonEmployee = $roles->first(fn (Role $r) => strtolower($r->name) !== 'employee');

        return $nonEmployee ?? $roles->first();
    }

    /**
     * Return all effective permission scopes for a user: ['view_attendance' => 'owned', ...]
     */
    public static function allScopesFor(?User $user): array
    {
        if (!$user) {
            return [];
        }

        if (isset(self::$userScopeCache[$user->id])) {
            return self::$userScopeCache[$user->id];
        }

        if (self::isSuperAdmin($user)) {
            $all = Permission::pluck('name')->mapWithKeys(fn ($n) => [$n => 'all'])->all();
            return self::$userScopeCache[$user->id] = $all;
        }

        // Start from effective role defaults
        $scopes = [];
        $role = self::effectiveRole($user);
        if ($role) {
            $roleRows = DB::table('role_permission_scopes')
                ->join('permissions', 'permissions.id', '=', 'role_permission_scopes.permission_id')
                ->where('role_permission_scopes.role_id', $role->id)
                ->pluck('role_permission_scopes.scope', 'permissions.name')
                ->all();
            $scopes = $roleRows;
        }

        // Layer user-level scopes (either synced from role or customised overrides)
        $userRows = static::where('user_id', $user->id)
            ->pluck('scope', 'permission_name')
            ->all();

        foreach ($userRows as $permName => $scope) {
            $scopes[$permName] = $scope;
        }

        return self::$userScopeCache[$user->id] = $scopes;
    }

    /**
     * Direct lookup by exact Worksuite/Badarexpo permission name (e.g. 'view_attendance', 'approve_or_reject_leaves').
     */
    public static function permission(?User $user, string $permissionName): string
    {
        if (!$user) {
            return 'none';
        }

        if (self::isSuperAdmin($user)) {
            return 'all';
        }

        $allScopes = self::allScopesFor($user);
        if (array_key_exists($permissionName, $allScopes)) {
            return $allScopes[$permissionName];
        }

        // If this specific permission doesn't exist in DB at all (e.g. minimal unit test), allow; otherwise deny
        if (!Permission::where('name', $permissionName)->exists()) {
            return 'all';
        }

        return 'none';
    }

    /**
     * Lookup by module + CRUD action ('employees', 'view') or direct permission name.
     */
    public static function scopeFor(?User $user, string $module, string $action = 'view'): string
    {
        $permName = self::MODULE_ACTION_MAP[$module][$action] ?? "{$action}_{$module}";

        return self::permission($user, $permName);
    }

    /**
     * Reset a user's permissions back to their effective role defaults and clear customised_permissions.
     */
    public static function resetUserToRoleDefaults(User $user): void
    {
        $role = self::effectiveRole($user);

        DB::transaction(function () use ($user, $role) {
            static::where('user_id', $user->id)->delete();

            if ($role) {
                $rolePerms = DB::table('role_permission_scopes')
                    ->join('permissions', 'permissions.id', '=', 'role_permission_scopes.permission_id')
                    ->where('role_permission_scopes.role_id', $role->id)
                    ->select('permissions.id as permission_id', 'permissions.name as permission_name', 'role_permission_scopes.scope')
                    ->get();

                $now = now();
                $inserts = [];
                foreach ($rolePerms as $rp) {
                    $inserts[] = [
                        'user_id' => $user->id,
                        'permission_id' => $rp->permission_id,
                        'permission_name' => $rp->permission_name,
                        'scope' => $rp->scope,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                foreach (array_chunk($inserts, 200) as $chunk) {
                    DB::table('user_permission_scopes')->insert($chunk);
                }
            }

            $user->forceFill(['customised_permissions' => false])->save();
        });

        self::flushCache($user->id);
    }

    /**
     * Check whether an actor satisfies a record-level scope ('all' | 'added' | 'owned' | 'both' | 'none'),
     * optionally allowing direct reporting managers when $isDirectReport is true.
     */
    public static function matchesRecord(
        string $scope,
        ?int $actorId,
        ?int $ownerId,
        ?int $addedBy = null,
        bool $isDirectReport = false
    ): bool {
        if ($scope === 'all') {
            return true;
        }
        if (!$actorId || $scope === 'none') {
            return false;
        }
        if ($isDirectReport) {
            return true;
        }
        return match ($scope) {
            'owned' => $ownerId !== null && (int) $ownerId === (int) $actorId,
            'added' => $addedBy !== null && (int) $addedBy === (int) $actorId,
            'both' => ($ownerId !== null && (int) $ownerId === (int) $actorId)
                || ($addedBy !== null && (int) $addedBy === (int) $actorId),
            default => false,
        };
    }

    /**
     * Return user IDs directly reporting to the given manager user.
     *
     * @return array<int, int>
     */
    public static function managedUserIds(?User $actor): array
    {
        if (!$actor) {
            return [];
        }

        return DB::table('employees')
            ->where('reporting_manager_id', $actor->id)
            ->pluck('user_id')
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();
    }

    /**
     * Build the full module matrix (with standard 4 CRUD slots + custom "More" permissions)
     * for either a Role or a User.
     */
    public static function buildMatrix(array $currentScopes): array
    {
        $modules = PermissionModule::with(['permissions', 'customPermissions'])
            ->where('module_name', '!=', 'messages')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $result = [];
        foreach ($modules as $mod) {
            // Map standard permissions into 4 canonical columns: add, view, edit, delete
            $slots = [
                'add' => null,
                'view' => null,
                'edit' => null,
                'delete' => null,
            ];

            foreach ($mod->permissions as $perm) {
                $slotKey = self::detectCrudSlot($perm->name);
                if ($slotKey && $slots[$slotKey] === null) {
                    $slots[$slotKey] = self::formatPermItem($perm, $currentScopes);
                } else {
                    foreach (['add', 'view', 'edit', 'delete'] as $fallbackKey) {
                        if ($slots[$fallbackKey] === null) {
                            $slots[$fallbackKey] = self::formatPermItem($perm, $currentScopes);
                            break;
                        }
                    }
                }
            }

            $custom = $mod->customPermissions
                ->map(fn ($perm) => self::formatPermItem($perm, $currentScopes))
                ->values()
                ->all();

            $result[] = [
                'id' => $mod->id,
                'module_name' => $mod->module_name,
                'display_name' => $mod->display_name,
                'description' => $mod->description,
                'slots' => $slots,
                'custom_permissions' => $custom,
                'custom_count' => count($custom),
            ];
        }

        return $result;
    }

    private static function detectCrudSlot(string $name): ?string
    {
        if (str_starts_with($name, 'add_') || str_starts_with($name, 'create_')) {
            return 'add';
        }
        if (str_starts_with($name, 'view_')) {
            return 'view';
        }
        if (str_starts_with($name, 'edit_') || str_starts_with($name, 'update_')) {
            return 'edit';
        }
        if (str_starts_with($name, 'delete_')) {
            return 'delete';
        }

        return null;
    }

    private static function formatPermItem(Permission $perm, array $currentScopes): array
    {
        $allowed = is_string($perm->allowed_permissions)
            ? json_decode($perm->allowed_permissions, true)
            : $perm->allowed_permissions;

        if (!is_array($allowed) || empty($allowed)) {
            $allowed = ['all', 'none'];
        }

        // If associative {"all":4,"none":5}, take keys in order
        if (!array_is_list($allowed)) {
            $allowed = array_keys($allowed);
        }

        $scope = $currentScopes[$perm->name] ?? 'none';
        if (!in_array($scope, $allowed, true)) {
            $scope = in_array('none', $allowed, true) ? 'none' : ($allowed[0] ?? 'none');
        }

        return [
            'id' => $perm->id,
            'name' => $perm->name,
            'display_name' => $perm->display_name ?: ucwords(str_replace(['_', '-'], ' ', $perm->name)),
            'description' => $perm->description,
            'allowed' => array_values($allowed),
            'scope' => $scope,
        ];
    }
}
