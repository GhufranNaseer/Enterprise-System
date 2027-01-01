<?php

namespace App\Console\Commands;

use App\Modules\Core\Models\PermissionScope;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class SyncBadarexpoRbac extends Command
{
    protected $signature = 'hr:sync-badarexpo-rbac {--source-db=pms_badar : Source MySQL database name from Pms-badarexpo}';

    protected $description = 'Sync all modules, permissions, roles, employee assignments, departments, designations, and user permission scopes from Pms-badarexpo DB';

    private const MODULE_LABELS = [
        'clients' => 'Clients',
        'employees' => 'Employees',
        'projects' => 'Projects',
        'attendance' => 'Attendance',
        'tasks' => 'Tasks',
        'estimates' => 'Estimates',
        'invoices' => 'Invoices',
        'payments' => 'Payments',
        'timelogs' => 'Time Logs',
        'tickets' => 'Tickets',
        'events' => 'Events',
        'notices' => 'Notice Board',
        'leaves' => 'Leaves',
        'leads' => 'Leads',
        'holidays' => 'Holidays',
        'products' => 'Products',
        'expenses' => 'Expenses',
        'contracts' => 'Contracts',
        'reports' => 'Reports',
        'settings' => 'Settings',
        'dashboards' => 'Dashboards',
        'orders' => 'Orders',
        'knowledgebase' => 'Knowledge Base',
        'bankaccount' => 'Bank Account',
        'messages' => 'Messages',
        'zoom' => 'Zoom',
        'recruit' => 'Recruit',
        'daily_reports' => 'Daily Reports',
        'gate_pass' => 'Gate Pass',
        'work_order' => 'Work Order',
        'crm_email' => 'CRM Email',
        'feedback' => 'Feedback',
        'biometric' => 'Biometric',
        'inventory' => 'Inventory',
        'procurement' => 'Procurement',
    ];

    public function handle(): int
    {
        $sourceDb = (string) $this->option('source-db');

        // Configure dynamic connection pointing to pms_badar on same MySQL host
        $baseMysql = config('database.connections.mysql');
        $baseMysql['database'] = $sourceDb;
        Config::set('database.connections.badarexpo_src', $baseMysql);
        $src = DB::connection('badarexpo_src');

        $this->info("Connecting to source DB '{$sourceDb}'...");
        $typeMap = $src->table('permission_types')->pluck('name', 'id')->all(); // 1=>added, 2=>owned, 3=>both, 4=>all, 5=>none

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        DB::statement('SET FOREIGN_KEY_CHECKS=0');

        try {
            // 1. Sync Departments (teams) & Designations so no employee has orphan/missing dept or desig
            $srcTeams = $src->table('teams')->orderBy('id')->get();
            foreach ($srcTeams as $team) {
                DB::table('departments')->updateOrInsert(
                    ['id' => $team->id],
                    [
                        'name' => $team->team_name,
                        'parent_id' => $team->parent_id,
                        'updated_at' => now(),
                        'created_at' => $team->created_at ?? now(),
                    ]
                );
            }
            $this->info('Synced ' . count($srcTeams) . ' departments.');

            $srcDesigs = $src->table('designations')->orderBy('id')->get();
            foreach ($srcDesigs as $des) {
                DB::table('designations')->updateOrInsert(
                    ['id' => $des->id],
                    [
                        'name' => $des->name,
                        'parent_id' => $des->parent_id,
                        'updated_at' => now(),
                        'created_at' => $des->created_at ?? now(),
                    ]
                );
            }
            $this->info('Synced ' . count($srcDesigs) . ' designations.');

            // 2. Sync Employees fields (employee_code, department_id, designation_id, reporting_manager_id, added_by) & users.is_employee + customised_permissions
            $existingUserIds = array_flip(DB::table('users')->pluck('id')->all());
            $srcUsers = $src->table('users')->select('id', 'customised_permissions')->get();
            foreach ($srcUsers as $u) {
                if (isset($existingUserIds[$u->id])) {
                    DB::table('users')->where('id', $u->id)->update([
                        'customised_permissions' => (bool) $u->customised_permissions,
                    ]);
                }
            }

            $cleanDate = static function ($val): ?string {
                if (!$val || !is_string($val)) {
                    return null;
                }
                $val = substr(trim($val), 0, 10);
                if ($val === '' || str_starts_with($val, '0000') || str_contains($val, '-00')) {
                    return null;
                }
                if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $val, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
                    return null;
                }
                return $val;
            };

            $srcEmpDetails = $src->table('employee_details')->get();
            $empUserIds = [];
            foreach ($srcEmpDetails as $ed) {
                if (!isset($existingUserIds[$ed->user_id])) {
                    continue;
                }
                $empUserIds[] = $ed->user_id;
                $reportingTo = ($ed->reporting_to && isset($existingUserIds[$ed->reporting_to])) ? $ed->reporting_to : null;

                DB::table('employees')->where('user_id', $ed->user_id)->update([
                    'employee_code' => $ed->employee_id ?: ('EMP-' . $ed->user_id),
                    'department_id' => $ed->department_id,
                    'designation_id' => $ed->designation_id,
                    'reporting_manager_id' => $reportingTo,
                    'added_by' => $ed->added_by,
                    'joining_date' => $cleanDate($ed->joining_date ?? null) ?? DB::table('employees')->where('user_id', $ed->user_id)->value('joining_date'),
                    'last_date' => $cleanDate($ed->last_date ?? null),
                    'probation_end_date' => $cleanDate($ed->probation_end_date ?? null),
                    'notice_period_start_date' => $cleanDate($ed->notice_period_start_date ?? null),
                    'notice_period_end_date' => $cleanDate($ed->notice_period_end_date ?? null),
                    'contract_end_date' => $cleanDate($ed->contract_end_date ?? null),
                    'internship_end_date' => $cleanDate($ed->internship_end_date ?? null),
                    'marriage_anniversary_date' => $cleanDate($ed->marriage_anniversary_date ?? null),
                ]);
            }
            if (!empty($empUserIds)) {
                DB::table('users')->whereIn('id', $empUserIds)->update(['is_employee' => true]);
            }
            // Also ensure any user present in employees table has is_employee = true
            $localEmpUserIds = DB::table('employees')->pluck('user_id')->all();
            if (!empty($localEmpUserIds)) {
                DB::table('users')->whereIn('id', $localEmpUserIds)->update(['is_employee' => true]);
            }
            $this->info('Updated ' . count($localEmpUserIds) . ' employee records & is_employee flags.');

            // 3. Sync Permission Modules
            DB::table('permission_modules')->truncate();
            $srcModules = $src->table('modules')->orderBy('id')->get();
            $sort = 1;
            foreach ($srcModules as $m) {
                $label = self::MODULE_LABELS[$m->module_name] ?? ucwords(str_replace(['_', '-'], ' ', $m->module_name));
                DB::table('permission_modules')->insert([
                    'id' => $m->id,
                    'module_name' => $m->module_name,
                    'display_name' => $label,
                    'description' => $m->description,
                    'sort_order' => $sort++,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
            $this->info('Synced ' . count($srcModules) . ' permission modules.');

            // 4. Sync Permissions (preserving exact IDs from pms_badar!)
            DB::table('role_has_permissions')->truncate();
            DB::table('model_has_permissions')->truncate();
            DB::table('role_permission_scopes')->truncate();
            DB::table('user_permission_scopes')->truncate();
            DB::table('permissions')->truncate();

            $srcPerms = $src->table('permissions')->orderBy('id')->get();
            $permRows = [];
            $permNameById = [];
            foreach ($srcPerms as $p) {
                $allowedAssoc = json_decode((string) $p->allowed_permissions, true);
                $allowedKeys = is_array($allowedAssoc) && !empty($allowedAssoc)
                    ? array_keys($allowedAssoc)
                    : ['all', 'none'];

                $permNameById[$p->id] = $p->name;
                $permRows[] = [
                    'id' => $p->id,
                    'name' => $p->name,
                    'guard_name' => 'web',
                    'module_id' => $p->module_id,
                    'display_name' => $p->display_name ?: ucwords(str_replace(['_', '-'], ' ', $p->name)),
                    'description' => $p->description,
                    'is_custom' => (bool) $p->is_custom,
                    'allowed_permissions' => json_encode(array_values($allowedKeys)),
                    'sort_order' => $p->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
            foreach (array_chunk($permRows, 200) as $chunk) {
                DB::table('permissions')->insert($chunk);
            }
            $this->info('Synced ' . count($permRows) . ' permissions (standard + More custom sub-permissions).');

            // 5. Sync Roles (preserving exact IDs & display_name from pms_badar!)
            DB::table('model_has_roles')->truncate();
            DB::table('roles')->truncate();

            $srcRoles = $src->table('roles')->orderBy('id')->get();
            foreach ($srcRoles as $r) {
                DB::table('roles')->insert([
                    'id' => $r->id,
                    'name' => $r->name,
                    'display_name' => $r->display_name ?: ucwords(str_replace(['_', '-'], ' ', $r->name)),
                    'guard_name' => 'web',
                    'created_at' => $r->created_at ?? now(),
                    'updated_at' => $r->updated_at ?? now(),
                ]);
            }
            $this->info('Synced ' . count($srcRoles) . ' roles from Pms-badarexpo.');

            // 6. Sync role_user -> Spatie model_has_roles
            $validRoleIds = array_flip(DB::table('roles')->pluck('id')->all());
            $srcRoleUsers = $src->table('role_user')->get();
            $mhrInserts = [];
            $seenRoleUser = [];
            foreach ($srcRoleUsers as $ru) {
                if (!isset($existingUserIds[$ru->user_id]) || !isset($validRoleIds[$ru->role_id])) {
                    continue;
                }
                $key = $ru->role_id . ':' . $ru->user_id;
                if (isset($seenRoleUser[$key])) {
                    continue;
                }
                $seenRoleUser[$key] = true;
                $mhrInserts[] = [
                    'role_id' => $ru->role_id,
                    'model_type' => \App\Models\User::class,
                    'model_id' => $ru->user_id,
                ];
            }
            foreach (array_chunk($mhrInserts, 200) as $chunk) {
                DB::table('model_has_roles')->insert($chunk);
            }
            $this->info('Synced ' . count($mhrInserts) . ' user-role assignments.');

            // 7. Sync permission_role -> role_permission_scopes (+ Spatie role_has_permissions when scope !== 'none')
            $srcPermRoles = $src->table('permission_role')->get();
            $rpsInserts = [];
            $rhpInserts = [];
            $seenRps = [];
            foreach ($srcPermRoles as $pr) {
                if (!isset($validRoleIds[$pr->role_id]) || !isset($permNameById[$pr->permission_id])) {
                    continue;
                }
                $key = $pr->role_id . ':' . $pr->permission_id;
                if (isset($seenRps[$key])) {
                    continue;
                }
                $seenRps[$key] = true;
                $scope = $typeMap[$pr->permission_type_id] ?? 'none';

                $rpsInserts[] = [
                    'role_id' => $pr->role_id,
                    'permission_id' => $pr->permission_id,
                    'scope' => $scope,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];

                if ($scope !== 'none') {
                    $rhpInserts[] = [
                        'permission_id' => $pr->permission_id,
                        'role_id' => $pr->role_id,
                    ];
                }
            }
            foreach (array_chunk($rpsInserts, 500) as $chunk) {
                DB::table('role_permission_scopes')->insert($chunk);
            }
            // Admin role gets all permissions in role_permission_scopes as 'all'
            $adminRole = Role::where('name', 'admin')->first();
            if ($adminRole) {
                $adminRps = [];
                foreach ($permNameById as $pid => $pname) {
                    if (!isset($seenRps[$adminRole->id . ':' . $pid])) {
                        $adminRps[] = [
                            'role_id' => $adminRole->id,
                            'permission_id' => $pid,
                            'scope' => 'all',
                            'created_at' => now(),
                            'updated_at' => now(),
                        ];
                        $rhpInserts[] = [
                            'permission_id' => $pid,
                            'role_id' => $adminRole->id,
                        ];
                    }
                }
                foreach (array_chunk($adminRps, 500) as $chunk) {
                    DB::table('role_permission_scopes')->insert($chunk);
                }
            }
            foreach (array_chunk($rhpInserts, 500) as $chunk) {
                DB::table('role_has_permissions')->insert($chunk);
            }
            $this->info('Synced ' . count($rpsInserts) . ' role permission scopes.');

            // 8. Sync user_permissions -> user_permission_scopes
            $totalUserPerms = 0;
            $src->table('user_permissions')->orderBy('id')->chunk(2000, function ($rows) use ($existingUserIds, $permNameById, $typeMap, &$totalUserPerms) {
                $upsInserts = [];
                $now = now();
                foreach ($rows as $up) {
                    if (!isset($existingUserIds[$up->user_id]) || !isset($permNameById[$up->permission_id])) {
                        continue;
                    }
                    $scope = $typeMap[$up->permission_type_id] ?? 'none';
                    $upsInserts[] = [
                        'user_id' => $up->user_id,
                        'permission_id' => $up->permission_id,
                        'permission_name' => $permNameById[$up->permission_id],
                        'scope' => $scope,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                if (!empty($upsInserts)) {
                    DB::table('user_permission_scopes')->upsert(
                        $upsInserts,
                        ['user_id', 'permission_name'],
                        ['permission_id', 'scope', 'updated_at']
                    );
                    $totalUserPerms += count($upsInserts);
                }
            });
            $this->info("Synced {$totalUserPerms} individual user permission scopes.");
        } finally {
            DB::statement('SET FOREIGN_KEY_CHECKS=1');
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        PermissionScope::flushCache();

        $this->info('Badarexpo RBAC & Employee sync completed successfully!');

        return self::SUCCESS;
    }
}
