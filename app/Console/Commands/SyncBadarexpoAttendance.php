<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoAttendance extends Command
{
    protected $signature = 'hr:sync-badarexpo-attendance {--source-db=pms_badar}';

    protected $description = 'Sync Shifts, Shift Schedules, Holidays, Attendance Settings, all Attendances (flags, shift_id, added_by), and Attendance Audit Logs from Pms-badarexpo into Pms-Revemp';

    public function handle(): int
    {
        $sourceDb = (string) $this->option('source-db');
        $host = config('database.connections.mysql.host', '127.0.0.1');
        $port = config('database.connections.mysql.port', '3306');
        $user = config('database.connections.mysql.username', 'root');
        $pass = config('database.connections.mysql.password', '');

        $src = new PDO("mysql:host={$host};port={$port};dbname={$sourceDb};charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $this->info("Connected to {$sourceDb}. Syncing Shifts, Holidays, Attendance Settings, Attendances, and Audit Logs...");

        $validUserIds = array_flip(
            DB::table('users')->pluck('id')->map(fn ($id) => (int) $id)->all()
        );

        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        $cleanDateTime = static function ($val): ?string {
            if (!$val || !is_string($val)) {
                return null;
            }
            $val = trim($val);
            if ($val === '' || str_starts_with($val, '0000') || str_contains($val, '-00-') || str_contains($val, '-00 ')) {
                return null;
            }
            if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})\s+\d{2}:\d{2}:\d{2}$/', $val, $m)) {
                return null;
            }
            if (!checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
                return null;
            }
            return $val;
        };

        try {
            // 1. Sync Shifts (employee_shifts -> shifts)
            $srcShifts = $src->query('SELECT * FROM employee_shifts ORDER BY id')->fetchAll();
            $validShiftIds = [];
            foreach ($srcShifts as $s) {
                $sid = (int) $s['id'];
                $validShiftIds[$sid] = true;

                $openDays = null;
                if (!empty($s['office_open_days'])) {
                    $decoded = json_decode((string) $s['office_open_days'], true);
                    if (is_array($decoded)) {
                        $openDays = json_encode(array_values(array_map('intval', $decoded)));
                    }
                }

                DB::table('shifts')->updateOrInsert(
                    ['id' => $sid],
                    [
                        'name' => $s['shift_name'] ?: 'Shift #' . $sid,
                        'short_code' => $s['shift_short_code'] ?: null,
                        'color' => $s['color'] ?: '#2563eb',
                        'office_start_time' => $s['office_start_time'] ?: '09:00:00',
                        'office_end_time' => $s['office_end_time'] ?: '17:30:00',
                        'halfday_mark_time' => $s['halfday_mark_time'] ?: null,
                        'late_mark_duration' => (int) ($s['late_mark_duration'] ?? 0),
                        'clockin_in_day' => (int) ($s['clockin_in_day'] ?? 1),
                        'early_clock_in' => is_numeric($s['early_clock_in'] ?? null) ? (int) $s['early_clock_in'] : null,
                        'office_open_days' => $openDays,
                        'created_at' => $s['created_at'] ?? now(),
                        'updated_at' => $s['updated_at'] ?? now(),
                    ]
                );
            }
            $this->info('Synced ' . count($srcShifts) . ' shifts.');

            // 2. Sync Attendance Settings (including default_employee_shift -> default_shift_id & General Shift open days)
            $srcSet = $src->query('SELECT * FROM attendance_settings ORDER BY id LIMIT 1')->fetch();
            if ($srcSet) {
                $defaultShiftId = !empty($srcSet['default_employee_shift']) && isset($validShiftIds[(int) $srcSet['default_employee_shift']])
                    ? (int) $srcSet['default_employee_shift']
                    : null;

                // Prefer default shift's office_open_days if present (in Badarexpo General Shift has Mon-Sat [1..6])
                $openDaysJson = '[1,2,3,4,5]';
                if ($defaultShiftId) {
                    $shiftOpen = DB::table('shifts')->where('id', $defaultShiftId)->value('office_open_days');
                    if ($shiftOpen) {
                        $openDaysJson = $shiftOpen;
                    }
                } elseif (!empty($srcSet['office_open_days'])) {
                    $decoded = json_decode((string) $srcSet['office_open_days'], true);
                    if (is_array($decoded)) {
                        $openDaysJson = json_encode(array_values(array_map('intval', $decoded)));
                    }
                }

                $defaultShiftRow = $defaultShiftId ? DB::table('shifts')->where('id', $defaultShiftId)->first() : null;
                $rawIps = !empty($srcSet['ip_address']) ? json_decode((string) $srcSet['ip_address'], true) : [];
                $cleanIps = is_array($rawIps)
                    ? array_values(array_filter(array_map(static fn ($v) => is_string($v) ? trim($v) : '', $rawIps)))
                    : [];

                DB::table('attendance_settings')->updateOrInsert(
                    ['id' => 1],
                    [
                        'office_start_time' => $defaultShiftRow->office_start_time ?? $srcSet['office_start_time'] ?? '09:00:00',
                        'office_end_time' => $defaultShiftRow->office_end_time ?? $srcSet['office_end_time'] ?? '17:30:00',
                        'halfday_mark_time' => $defaultShiftRow->halfday_mark_time ?? ($srcSet['halfday_mark_time'] ?: null),
                        'late_mark_duration' => (int) ($defaultShiftRow->late_mark_duration ?? $srcSet['late_mark_duration'] ?? 20),
                        'late_mark_count_deduction' => (int) ($srcSet['late_mark_count_deduction'] ?? 3),
                        'half_day_count_deduction' => (int) ($srcSet['half_day_count_deduction'] ?? 2),
                        'clockin_in_day' => (int) ($defaultShiftRow->clockin_in_day ?? $srcSet['clockin_in_day'] ?? 1),
                        'employee_clock_in_out' => ($srcSet['employee_clock_in_out'] ?? 'no') === 'yes' ? 1 : 0,
                        'show_clock_in_button' => ($srcSet['show_clock_in_button'] ?? 'no') === 'yes' ? 1 : 0,
                        'auto_clock_in' => ($srcSet['auto_clock_in'] ?? 'no') === 'yes' ? 1 : 0,
                        'auto_clock_in_location' => $srcSet['auto_clock_in_location'] ?: 'office',
                        'save_current_location' => !empty($srcSet['save_current_location']) ? 1 : 0,
                        'ip_check' => ($srcSet['ip_check'] ?? 'no') === 'yes' ? 1 : 0,
                        'ip_address' => json_encode($cleanIps),
                        'radius_check' => ($srcSet['radius_check'] ?? 'no') === 'yes' ? 1 : 0,
                        'radius' => is_numeric($srcSet['radius'] ?? null) ? (int) $srcSet['radius'] : null,
                        'week_start_from' => (string) ($srcSet['week_start_from'] ?? '1'),
                        'allow_shift_change' => !empty($srcSet['allow_shift_change']) ? 1 : 0,
                        'alert_after_status' => !empty($srcSet['alert_after_status']) ? 1 : 0,
                        'alert_after' => is_numeric($srcSet['alert_after'] ?? null) ? (int) $srcSet['alert_after'] : 60,
                        'office_open_days' => $openDaysJson,
                        'default_shift_id' => $defaultShiftId,
                        'created_at' => $srcSet['created_at'] ?? now(),
                        'updated_at' => $srcSet['updated_at'] ?? now(),
                    ]
                );
                $this->info("Synced attendance_settings (default_shift_id={$defaultShiftId}, open_days={$openDaysJson}).");
            }

            // 3. Sync Shift Schedules (employee_shift_schedules -> shift_schedules)
            DB::table('shift_schedules')->truncate();
            $srcSchedules = $src->query('SELECT * FROM employee_shift_schedules ORDER BY id')->fetchAll();
            $schedCount = 0;
            foreach ($srcSchedules as $sch) {
                $uid = (int) $sch['user_id'];
                $sid = (int) $sch['employee_shift_id'];
                if (!isset($validUserIds[$uid]) || !isset($validShiftIds[$sid])) {
                    continue;
                }
                $addedBy = !empty($sch['added_by']) && isset($validUserIds[(int) $sch['added_by']]) ? (int) $sch['added_by'] : null;
                DB::table('shift_schedules')->insert([
                    'id' => (int) $sch['id'],
                    'user_id' => $uid,
                    'shift_id' => $sid,
                    'added_by' => $addedBy,
                    'date' => $sch['date'],
                    'remarks' => $sch['remarks'] ? substr((string) $sch['remarks'], 0, 500) : null,
                    'created_at' => $sch['created_at'] ?? now(),
                    'updated_at' => $sch['updated_at'] ?? now(),
                ]);
                $schedCount++;
            }
            $this->info("Synced {$schedCount} shift schedules.");

            // 4. Sync Holidays (holidays.occassion -> holidays.occasion)
            DB::table('holidays')->truncate();
            $srcHolidays = $src->query('SELECT * FROM holidays ORDER BY date, id')->fetchAll();
            foreach ($srcHolidays as $h) {
                $hAddedBy = !empty($h['added_by']) && isset($validUserIds[(int) $h['added_by']]) ? (int) $h['added_by'] : null;
                DB::table('holidays')->insert([
                    'id' => (int) $h['id'],
                    'date' => $h['date'],
                    'occasion' => $h['occassion'] ?: 'Holiday',
                    'holiday_type' => $h['holiday_type'] ?: null,
                    'event_id' => is_numeric($h['event_id'] ?? null) ? (int) $h['event_id'] : null,
                    'added_by' => $hAddedBy,
                    'created_at' => $h['created_at'] ?? now(),
                    'updated_at' => $h['updated_at'] ?? now(),
                ]);
            }
            $this->info('Synced ' . count($srcHolidays) . ' holidays.');

            // 5. Sync All Attendances (late='yes'->1, half_day='yes'->1, employee_shift_id->shift_id, added_by, coordinates, IPs)
            DB::table('attendances')->truncate();
            $stmtAtt = $src->query('SELECT * FROM attendances ORDER BY id');
            $attBatch = [];
            $attCount = 0;
            $lateSynced = 0;
            $halfSynced = 0;
            $validAttIds = [];

            while ($a = $stmtAtt->fetch()) {
                $uid = (int) $a['user_id'];
                if (!isset($validUserIds[$uid])) {
                    continue;
                }
                $aid = (int) $a['id'];
                $validAttIds[$aid] = true;

                $addedBy = !empty($a['added_by']) && isset($validUserIds[(int) $a['added_by']])
                    ? (int) $a['added_by']
                    : null;
                $shiftId = !empty($a['employee_shift_id']) && isset($validShiftIds[(int) $a['employee_shift_id']])
                    ? (int) $a['employee_shift_id']
                    : null;

                $isLate = ($a['late'] ?? 'no') === 'yes';
                $isHalf = ($a['half_day'] ?? 'no') === 'yes';
                if ($isLate) {
                    $lateSynced++;
                }
                if ($isHalf) {
                    $halfSynced++;
                }

                $clockInClean = $cleanDateTime($a['clock_in_time'] ?? null);
                if (!$clockInClean) {
                    continue;
                }

                $attBatch[] = [
                    'id' => $aid,
                    'user_id' => $uid,
                    'added_by' => $addedBy,
                    'shift_id' => $shiftId,
                    'clock_in_time' => $clockInClean,
                    'clock_out_time' => $cleanDateTime($a['clock_out_time'] ?? null),
                    'shift_start_time' => $cleanDateTime($a['shift_start_time'] ?? null),
                    'shift_end_time' => $cleanDateTime($a['shift_end_time'] ?? null),
                    'clock_in_ip' => $a['clock_in_ip'] ? substr((string) $a['clock_in_ip'], 0, 60) : null,
                    'clock_out_ip' => $a['clock_out_ip'] ? substr((string) $a['clock_out_ip'], 0, 60) : null,
                    'working_from' => $a['working_from'] ? substr((string) $a['working_from'], 0, 100) : 'office',
                    'work_from_type' => $a['work_from_type'] ?: 'office',
                    'source' => $a['source'] ?: 'manual_admin',
                    'late' => $isLate ? 1 : 0,
                    'half_day' => $isHalf ? 1 : 0,
                    'overwrite_attendance' => ($a['overwrite_attendance'] ?? 'no') === 'yes' ? 1 : 0,
                    'latitude' => is_numeric($a['latitude'] ?? null) ? $a['latitude'] : null,
                    'longitude' => is_numeric($a['longitude'] ?? null) ? $a['longitude'] : null,
                    'edit_reason' => null,
                    'created_at' => $cleanDateTime($a['created_at'] ?? null) ?? now(),
                    'updated_at' => $cleanDateTime($a['updated_at'] ?? null) ?? now(),
                ];
                $attCount++;

                if (count($attBatch) >= 500) {
                    DB::table('attendances')->insert($attBatch);
                    $attBatch = [];
                }
            }
            if (!empty($attBatch)) {
                DB::table('attendances')->insert($attBatch);
            }
            $this->info("Synced {$attCount} attendances ({$lateSynced} late, {$halfSynced} half-day).");

            // 6. Sync Attendance Audit Logs (all 22,772 historical biometric & manual audit logs!)
            DB::table('attendance_audit_logs')->truncate();
            $stmtLogs = $src->query('SELECT * FROM attendance_audit_logs ORDER BY id');
            $logBatch = [];
            $logCount = 0;

            while ($log = $stmtLogs->fetch()) {
                $uid = (int) $log['user_id'];
                if (!isset($validUserIds[$uid])) {
                    continue;
                }
                $attId = !empty($log['attendance_id']) && isset($validAttIds[(int) $log['attendance_id']])
                    ? (int) $log['attendance_id']
                    : null;
                $perfId = !empty($log['performed_by']) && isset($validUserIds[(int) $log['performed_by']])
                    ? (int) $log['performed_by']
                    : null;

                $logBatch[] = [
                    'id' => (int) $log['id'],
                    'attendance_id' => $attId,
                    'user_id' => $uid,
                    'performed_by' => $perfId,
                    'ip_address' => $log['ip_address'] ? substr((string) $log['ip_address'], 0, 64) : null,
                    'action' => substr((string) ($log['action'] ?: 'updated'), 0, 40),
                    'source' => substr((string) ($log['source'] ?: 'biometric'), 0, 40),
                    'device_sn' => $log['device_sn'] ? substr((string) $log['device_sn'], 0, 100) : null,
                    'reason' => $log['reason'] ?: null,
                    'old_values' => $log['old_values'] ?: null,
                    'new_values' => $log['new_values'] ?: null,
                    'changed_fields' => $log['changed_fields'] ?: null,
                    'created_at' => $cleanDateTime($log['created_at'] ?? null) ?? now(),
                    'updated_at' => $cleanDateTime($log['updated_at'] ?? null) ?? now(),
                ];
                $logCount++;

                if (count($logBatch) >= 500) {
                    DB::table('attendance_audit_logs')->insert($logBatch);
                    $logBatch = [];
                }
            }
            if (!empty($logBatch)) {
                DB::table('attendance_audit_logs')->insert($logBatch);
            }
            $this->info("Synced {$logCount} attendance audit logs.");
        } finally {
            DB::statement('SET FOREIGN_KEY_CHECKS=1;');
        }

        return self::SUCCESS;
    }
}
