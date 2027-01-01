<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoBiometric extends Command
{
    protected $signature = 'hr:sync-badarexpo-biometric {--limit=500 : Max recent logs/history rows to sync}';
    protected $description = 'Safely sync Biometric devices, mappings, and recent logs from pms_badar into pms_revemp';

    public function handle(): int
    {
        $limit = max(1, (int) $this->option('limit'));
        $host = config('database.connections.mysql.host', '127.0.0.1');
        $user = config('database.connections.mysql.username', 'root');
        $pass = config('database.connections.mysql.password', '');

        $badar = new PDO("mysql:host={$host};dbname=pms_badar;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        // 1. Devices
        $devices = $badar->query('SELECT * FROM biometric_devices')->fetchAll();
        foreach ($devices as $d) {
            DB::table('biometric_devices')->updateOrInsert(['id' => $d['id']], [
                'name' => $d['name'] ?? $d['device_name'] ?? ('Device #' . $d['id']),
                'serial_number' => $d['serial_number'] ?? $d['sn'] ?? ('SN-' . $d['id']),
                'ip_address' => $d['ip_address'] ?? null,
                'location' => $d['location'] ?? null,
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
                'biometric_user_id' => $m['biometric_user_id'] ?? $m['biometric_id'] ?? $m['machine_user_id'] ?? $m['device_user_id'] ?? (string) $m['user_id'],
                'biometric_device_id' => $m['biometric_device_id'] ?? null,
                'is_active' => $m['is_active'] ?? 1,
                'created_at' => $m['created_at'] ?? now(),
                'updated_at' => $m['updated_at'] ?? now(),
            ]);
            $mappedCount++;
        }
        $this->info("Synced employee_biometric_mappings: {$mappedCount}");

        // 3. Recent Raw Logs
        $rawLogs = $badar->query("SELECT * FROM biometric_raw_logs ORDER BY id DESC LIMIT {$limit}")->fetchAll();
        $rawIds = [];
        foreach ($rawLogs as $r) {
            $uid = $r['user_id'] ?? null;
            DB::table('biometric_raw_logs')->updateOrInsert(['id' => $r['id']], [
                'device_sn' => $r['device_sn'] ?? 'SN-1',
                'biometric_user_id' => $r['biometric_user_id'] ?? $r['biometric_id'] ?? $r['machine_user_id'] ?? $r['device_user_id'] ?? '0',
                'user_id' => ($uid && isset($validUserIds[$uid])) ? $uid : null,
                'punch_time' => $r['punch_time'] ?? $r['timestamp'] ?? $r['att_time'] ?? $r['log_time'] ?? $r['created_at'] ?? now(),
                'state' => $r['state'] ?? $r['punch_type'] ?? 'check_in',
                'status' => $r['status'] ?? (($r['is_processed'] ?? 0) ? 'processed' : 'pending'),
                'error_message' => $r['error_message'] ?? null,
                'created_at' => $r['created_at'] ?? now(),
                'updated_at' => $r['updated_at'] ?? now(),
            ]);
            $rawIds[] = (int) $r['id'];
        }
        $this->info('Synced biometric_raw_logs: ' . count($rawLogs));

        // 4. Recent Sync Histories
        $histories = $badar->query("SELECT * FROM biometric_sync_histories ORDER BY id DESC LIMIT {$limit}")->fetchAll();
        foreach ($histories as $h) {
            DB::table('biometric_sync_histories')->updateOrInsert(['id' => $h['id']], [
                'biometric_device_id' => $h['biometric_device_id'] ?? $h['device_id'] ?? null,
                'device_sn' => $h['device_sn'] ?? 'SN-1',
                'records_fetched' => $h['records_fetched'] ?? $h['records_synced'] ?? 0,
                'records_processed' => $h['records_processed'] ?? 0,
                'records_failed' => $h['records_failed'] ?? 0,
                'status' => $h['status'] ?? 'success',
                'notes' => $h['notes'] ?? $h['error_message'] ?? null,
                'created_at' => $h['created_at'] ?? now(),
                'updated_at' => $h['updated_at'] ?? now(),
            ]);
        }
        $this->info('Synced biometric_sync_histories: ' . count($histories));

        // 5. Error Logs & Processed Attendances for synced raw logs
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
            $processed = $badar->query("SELECT * FROM biometric_processed_attendances WHERE biometric_raw_log_id IN ({$in})")->fetchAll();
            $procCount = 0;
            foreach ($processed as $p) {
                if (!isset($validAttendanceIds[$p['attendance_id']])) {
                    continue;
                }
                DB::table('biometric_processed_attendances')->updateOrInsert(['id' => $p['id']], [
                    'biometric_raw_log_id' => $p['biometric_raw_log_id'],
                    'attendance_id' => $p['attendance_id'],
                    'processed_by' => isset($validUserIds[$p['processed_by'] ?? 0]) ? $p['processed_by'] : null,
                    'processing_duration' => $p['processing_duration'] ?? null,
                    'created_at' => $p['created_at'] ?? now(),
                    'updated_at' => $p['updated_at'] ?? now(),
                ]);
                $procCount++;
            }
            $this->info("Synced biometric_processed_attendances: {$procCount}");
        }

        return self::SUCCESS;
    }
}
