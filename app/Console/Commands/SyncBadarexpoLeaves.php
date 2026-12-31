<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoLeaves extends Command
{
    protected $signature = 'hr:sync-badarexpo-leaves {--database=pms_badar : Source Badarexpo MySQL database name}';

    protected $description = 'Sync Leave Settings, Leave Types (quotas, entitlement, applicability), and Employee Leave Quotas (including individual custom overrides) from Pms-badarexpo';

    public function handle(): int
    {
        $sourceDb = (string) $this->option('database');
        $host = config('database.connections.mysql.host', '127.0.0.1');
        $port = config('database.connections.mysql.port', '3306');
        $user = config('database.connections.mysql.username', 'root');
        $pass = config('database.connections.mysql.password', '');

        $pdo = new PDO(
            "mysql:host={$host};port={$port};dbname={$sourceDb};charset=utf8mb4",
            (string) $user,
            (string) $pass,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );

        // 1. Sync Leave Settings + Company Leave Cycle
        $companyRow = $pdo->query('SELECT leaves_start_from, year_starts_from FROM companies ORDER BY id ASC LIMIT 1')->fetch(PDO::FETCH_ASSOC) ?: [];
        $leaveSettingRow = $pdo->query('SELECT manager_permission FROM leave_settings ORDER BY id ASC LIMIT 1')->fetch(PDO::FETCH_ASSOC) ?: [];

        $setting = LeaveSetting::firstOrNew(['id' => 1]);
        $setting->fill([
            'manager_permission' => $leaveSettingRow['manager_permission'] ?? 'approved',
            'leaves_start_from' => in_array($companyRow['leaves_start_from'] ?? '', ['joining_date', 'year_start'], true)
                ? $companyRow['leaves_start_from']
                : 'joining_date',
            'year_starts_from' => max(1, min(12, (int) ($companyRow['year_starts_from'] ?? 1))),
        ]);
        $setting->save();
        $this->info("Synced leave_settings: start={$setting->leaves_start_from}, month={$setting->year_starts_from}, manager={$setting->manager_permission}");

        // 2. Sync Leave Types
        $sourceTypes = $pdo->query('SELECT * FROM leave_types ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
        $normalizeJsonArray = static function (?string $raw): ?array {
            if ($raw === null || trim($raw) === '') {
                return null;
            }
            $decoded = json_decode($raw, true);
            if (!is_array($decoded)) {
                return null;
            }
            return array_values(array_map('strval', $decoded));
        };

        $syncedTypes = 0;
        foreach ($sourceTypes as $row) {
            DB::table('leave_types')->updateOrInsert(
                ['id' => (int) $row['id']],
                [
                    'name' => (string) ($row['type_name'] ?? 'Leave'),
                    'badge_code' => $row['badge_code'] !== '' ? $row['badge_code'] : null,
                    'color' => $row['color'] ?: '#2563eb',
                    'annual_quota' => max(0, (int) ($row['no_of_leaves'] ?? 0)),
                    'paid' => (bool) ($row['paid'] ?? 1),
                    'monthly_limit' => max(0, (int) ($row['monthly_limit'] ?? 0)),
                    'show_in_report_grid' => (bool) ($row['show_in_report_grid'] ?? 1),
                    'show_in_report_csv' => (bool) ($row['show_in_report_csv'] ?? 1),
                    'show_counter_on_create' => (bool) ($row['show_counter_on_create'] ?? 1),
                    'effective_after' => $row['effective_after'] !== null && $row['effective_after'] !== '' ? (int) $row['effective_after'] : null,
                    'effective_type' => $row['effective_type'] ?: 'days',
                    'unused_leave' => $row['unused_leave'] ?: 'carry forward',
                    'encashed' => (bool) ($row['encashed'] ?? 0),
                    'allowed_probation' => (bool) ($row['allowed_probation'] ?? 1),
                    'allowed_notice' => (bool) ($row['allowed_notice'] ?? 1),
                    'gender' => json_encode($normalizeJsonArray($row['gender'] ?? null)),
                    'marital_status' => json_encode($normalizeJsonArray($row['marital_status'] ?? null)),
                    'department' => json_encode($normalizeJsonArray($row['department'] ?? null)),
                    'designation' => json_encode($normalizeJsonArray($row['designation'] ?? null)),
                    'role' => json_encode($normalizeJsonArray($row['role'] ?? null)),
                    'created_at' => $row['created_at'] ?: now(),
                    'updated_at' => $row['updated_at'] ?: now(),
                ]
            );
            $syncedTypes++;
        }
        $this->info("Synced {$syncedTypes} leave_types with exact annual quotas, entitlement, and applicability.");

        // 3. Sync Employee Leave Quotas (preserving all individual custom overrides)
        $validUserIds = User::pluck('id')->flip()->all();
        $leaveTypesById = LeaveType::all()->keyBy('id');

        $sourceQuotas = $pdo->query('SELECT * FROM employee_leave_quotas ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
        $syncedQuotas = 0;
        $customCount = 0;

        foreach ($sourceQuotas as $q) {
            $uid = (int) $q['user_id'];
            $ltId = (int) $q['leave_type_id'];
            if (!isset($validUserIds[$uid]) || !$leaveTypesById->has($ltId)) {
                continue;
            }

            $days = max(0, (float) ($q['no_of_leaves'] ?? 0));
            $defaultDays = (float) $leaveTypesById[$ltId]->annual_quota;
            if (abs($days - $defaultDays) > 0.001) {
                $customCount++;
            }

            EmployeeLeaveQuota::updateOrCreate(
                [
                    'user_id' => $uid,
                    'leave_type_id' => $ltId,
                ],
                [
                    'allocated_days' => $days,
                ]
            );
            $syncedQuotas++;
        }

        // Backfill any active employee missing a quota record for any leave type
        $employeeUserIds = User::where('is_employee', true)->pluck('id')->all();
        $backfilled = 0;
        foreach ($employeeUserIds as $empUserId) {
            $existingTypeIds = EmployeeLeaveQuota::where('user_id', $empUserId)->pluck('leave_type_id')->flip()->all();
            foreach ($leaveTypesById as $ltId => $lt) {
                if (!isset($existingTypeIds[$ltId])) {
                    EmployeeLeaveQuota::create([
                        'user_id' => $empUserId,
                        'leave_type_id' => $ltId,
                        'allocated_days' => (float) $lt->annual_quota,
                    ]);
                    $backfilled++;
                }
            }
        }

        $this->info("Synced {$syncedQuotas} employee_leave_quotas ({$customCount} custom individual overrides preserved, {$backfilled} missing rows backfilled).");

        // 4. Sync Leaves group_token (from pms_badar.leaves.unique_id), paid status, manager pre-approvals, and metadata
        $paidByTypeId = LeaveType::pluck('paid', 'id')->map(fn ($v) => (bool) $v)->all();
        $sourceLeaves = $pdo->query('SELECT id, user_id, leave_type_id, unique_id, duration, half_day_type, leave_date, reason, status, reject_reason, approve_reason, manager_status_permission, added_by, approved_by, approved_at, created_at, updated_at FROM leaves ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);

        $syncedLeaves = 0;
        $groupedMultiRows = 0;
        DB::transaction(function () use ($sourceLeaves, $validUserIds, $leaveTypesById, $paidByTypeId, &$syncedLeaves, &$groupedMultiRows) {
            foreach ($sourceLeaves as $row) {
                $uid = (int) $row['user_id'];
                $ltId = (int) $row['leave_type_id'];
                if (!isset($validUserIds[$uid]) || !$leaveTypesById->has($ltId)) {
                    continue;
                }

                $uniqueId = isset($row['unique_id']) && trim((string) $row['unique_id']) !== ''
                    ? trim((string) $row['unique_id'])
                    : null;
                if ($uniqueId !== null && ($row['duration'] ?? '') === 'multiple') {
                    $groupedMultiRows++;
                }

                $addedBy = !empty($row['added_by']) && isset($validUserIds[(int) $row['added_by']]) ? (int) $row['added_by'] : null;
                $approvedBy = !empty($row['approved_by']) && isset($validUserIds[(int) $row['approved_by']]) ? (int) $row['approved_by'] : null;

                DB::table('leaves')->updateOrInsert(
                    ['id' => (int) $row['id']],
                    [
                        'user_id' => $uid,
                        'leave_type_id' => $ltId,
                        'group_token' => $uniqueId,
                        'duration' => $row['duration'] ?: 'single',
                        'half_day_type' => $row['half_day_type'] ?: null,
                        'leave_date' => $row['leave_date'],
                        'reason' => $row['reason'],
                        'status' => $row['status'] ?: 'pending',
                        'paid' => $paidByTypeId[$ltId] ?? true,
                        'approve_reason' => $row['approve_reason'] ?: null,
                        'reject_reason' => $row['reject_reason'] ?: null,
                        'manager_status_permission' => $row['manager_status_permission'] ?: null,
                        'approved_by' => $approvedBy,
                        'approved_at' => $row['approved_at'] ?: null,
                        'added_by' => $addedBy,
                        'created_at' => $row['created_at'] ?: now(),
                        'updated_at' => $row['updated_at'] ?: now(),
                    ]
                );
                $syncedLeaves++;
            }
        });

        $this->info("Synced {$syncedLeaves} leaves records ({$groupedMultiRows} multi-day rows linked via group_token).");

        return self::SUCCESS;
    }
}
