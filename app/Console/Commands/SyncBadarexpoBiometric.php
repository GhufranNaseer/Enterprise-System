<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoBiometric extends Command
{
    protected $signature = 'hr:sync-badarexpo-biometric {--limit=0 : Max recent logs/history rows to sync (0 = all)}';
    protected $description = 'Safely sync Biometric devices, mappings, and recent logs from pms_badar into pms_revemp';

    public function handle(): int
    {
        ini_set('memory_limit', '512M');
        $limit = max(0, (int) $this->option('limit'));
        $host = config('database.connections.mysql.host', '127.0.0.1');
        $user = config('database.connections.mysql.username', 'root');
        $pass = config('database.connections.mysql.password', '');

        $badar = new PDO("mysql:host={$host};dbname=pms_badar;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false,
        ]);

        // 1. Devices
        $devices = $badar->query('SELECT * FROM biometric_devices')->fetchAll();
        foreach ($devices as $d) {
            DB::table('biometric_devices')->updateOrInsert(['id' => $d['id']], [
                'name' => $d['device_name'] ?? $d['name'] ?? ('Device #' . $d['id']),
                'serial_number' => $d['device_sn'] ?? $d['serial_number'],
                'ip_address' => $d['ip_address'] ?? null,
                'port' => $d['port'] ?? 4370,
                'timezone' => $d['timezone'] ?? 'Asia/Karachi',
                'is_active' => $d['is_active'] ?? 1,
                'created_at' => $d['created_at'] ?? now(),
                'updated_at' => $d['updated_at'] ?? now(),
            ]);
        }
        $this->info('Synced biometric_devices: ' . count($devices));

        // 2. Mappings
        $validUserIds = DB::table('users')->pluck('id')->flip()->all();
        $mappings = $badar->query('SELECT * FROM employee_biometric_mappings')->fetchAll();
        $mappedCount = 0;
        foreach ($mappings as $m) {
            if (!isset($validUserIds[$m['user_id']])) {
                continue;
            }
            DB::table('employee_biometric_mappings')->updateOrInsert(['id' => $m['id']], [
                'user_id' => $m['user_id'],
                'biometric_user_id' => $m['machine_employee_id'],
                'biometric_device_id' => $m['biometric_device_id'] ?? null,
                'is_active' => $m['is_active'] ?? 1,
                'created_at' => $m['created_at'] ?? now(),
                'updated_at' => $m['updated_at'] ?? now(),
            ]);
            $mappedCount++;
        }
        $this->info("Synced employee_biometric_mappings: {$mappedCount}");

        // 3. Raw Logs (chunked)
        $limitSql = $limit > 0 ? " LIMIT {$limit}" : '';
        $rawLogs = $badar->query("SELECT * FROM biometric_raw_logs ORDER BY id DESC{$limitSql}");
        $rawIds = [];
        $bioToUser = DB::table('employee_biometric_mappings')->pluck('user_id', 'biometric_user_id')->all();
        $batch = [];
        $rawCount = 0;
        while ($r = $rawLogs->fetch()) {
            $bioId = (string) $r['machine_employee_id'];
            $uid = $bioToUser[$bioId] ?? null;
            $batch[] = [
                'id' => $r['id'],
                'device_sn' => $r['device_sn'],
                'biometric_user_id' => $bioId,
                'user_id' => ($uid && isset($validUserIds[$uid])) ? $uid : null,
                'punch_time' => $r['punch_time_utc'] ?? $r['device_time'] ?? $r['created_at'],
                'device_time' => $r['device_time'] ?? null,
                'state' => $r['punch_state'] ?? 'check_in',
                'status' => $r['status'] ?? 'pending',
                'raw_payload' => $r['raw_payload'] ?? null,
                'created_at' => $r['created_at'] ?? now(),
                'updated_at' => $r['updated_at'] ?? now(),
            ];
            if (count($rawIds) < 500) {
                $rawIds[] = (int) $r['id'];
            }
            $rawCount++;
            if (count($batch) >= 1000) {
                DB::table('biometric_raw_logs')->upsert($batch, ['id'], ['device_sn', 'biometric_user_id', 'user_id', 'punch_time', 'device_time', 'state', 'status', 'raw_payload', 'updated_at']);
                $batch = [];
            }
        }
        if (!empty($batch)) {
            DB::table('biometric_raw_logs')->upsert($batch, ['id'], ['device_sn', 'biometric_user_id', 'user_id', 'punch_time', 'device_time', 'state', 'status', 'raw_payload', 'updated_at']);
        }
        $this->info("Synced biometric_raw_logs: {$rawCount}");

        // 4. Sync Histories (chunked)
        $histories = $badar->query("SELECT * FROM biometric_sync_histories ORDER BY id DESC{$limitSql}");
        $hBatch = [];
        $hCount = 0;
        while ($h = $histories->fetch()) {
            $hBatch[] = [
                'id' => $h['id'],
                'biometric_device_id' => $h['biometric_device_id'] ?? null,
                'device_sn' => $h['device_sn'] ?? null,
                'sync_type' => $h['sync_type'] ?? 'auto',
                'started_at' => $h['started_at'] ?? null,
                'finished_at' => $h['finished_at'] ?? null,
                'records_fetched' => $h['records_received'] ?? 0,
                'records_processed' => $h['records_processed'] ?? 0,
                'records_failed' => $h['records_failed'] ?? 0,
                'status' => $h['status'] ?? 'success',
                'notes' => $h['message'] ?? null,
                'created_at' => $h['created_at'] ?? now(),
                'updated_at' => $h['updated_at'] ?? now(),
            ];
            $hCount++;
            if (count($hBatch) >= 1000) {
                DB::table('biometric_sync_histories')->upsert($hBatch, ['id'], ['sync_type', 'started_at', 'finished_at', 'records_fetched', 'records_processed', 'records_failed', 'status', 'notes', 'updated_at']);
                $hBatch = [];
            }
        }
        if (!empty($hBatch)) {
            DB::table('biometric_sync_histories')->upsert($hBatch, ['id'], ['sync_type', 'started_at', 'finished_at', 'records_fetched', 'records_processed', 'records_failed', 'status', 'notes', 'updated_at']);
        }
        $this->info("Synced biometric_sync_histories: {$hCount}");

        // 5. Error Logs & Processed Attendances
        if (!empty($rawIds)) {
            $in = implode(',', $rawIds);
            $errors = $badar->query("SELECT * FROM biometric_error_logs WHERE biometric_raw_log_id IN ({$in})")->fetchAll();
            foreach ($errors as $e) {
                DB::table('biometric_error_logs')->updateOrInsert(['id' => $e['id']], [
                    'biometric_raw_log_id' => $e['biometric_raw_log_id'],
                    'error_type' => $e['error_type'],
                    'error_message' => $e['error_message'],
                    'payload' => $e['payload'] ?? null,
                    'resolved_at' => $e['resolved_at'] ?? null,
                    'created_at' => $e['created_at'] ?? now(),
                    'updated_at' => $e['updated_at'] ?? now(),
                ]);
            }
            $this->info('Synced biometric_error_logs: ' . count($errors));

            $validAttendanceIds = DB::table('attendances')->pluck('id')->flip()->all();
            $processed = $badar->query("SELECT * FROM biometric_processed_attendances ORDER BY id DESC{$limitSql}");
            $pBatch = [];
            $procCount = 0;
            while ($p = $processed->fetch()) {
                if (!isset($validAttendanceIds[$p['attendance_id']])) {
                    continue;
                }
                $pBatch[] = [
                    'id' => $p['id'],
                    'biometric_raw_log_id' => $p['biometric_raw_log_id'],
                    'attendance_id' => $p['attendance_id'],
                    'processed_by' => isset($validUserIds[$p['processed_by'] ?? 0]) ? $p['processed_by'] : null,
                    'processing_duration' => $p['processing_duration'] ?? null,
                    'created_at' => $p['created_at'] ?? now(),
                    'updated_at' => $p['updated_at'] ?? now(),
                ];
                $procCount++;
                if (count($pBatch) >= 1000) {
                    DB::table('biometric_processed_attendances')->upsert($pBatch, ['id'], ['attendance_id', 'processed_by', 'processing_duration', 'updated_at']);
                    $pBatch = [];
                }
            }
            if (!empty($pBatch)) {
                DB::table('biometric_processed_attendances')->upsert($pBatch, ['id'], ['attendance_id', 'processed_by', 'processing_duration', 'updated_at']);
            }
            $this->info("Synced biometric_processed_attendances: {$procCount}");
        }

        return self::SUCCESS;
    }
}
