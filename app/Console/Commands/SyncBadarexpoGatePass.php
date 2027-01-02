<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoGatePass extends Command
{
    protected $signature = 'gatepass:sync-badarexpo {--limit=0 : Max rows per table (0 = all)}';
    protected $description = 'Sync all 6 Gate Pass tables from pms_badar into pms_revemp';

    public function handle(): int
    {
        ini_set('memory_limit', '512M');
        $limit = max(0, (int) $this->option('limit'));
        $limitSql = $limit > 0 ? " LIMIT {$limit}" : '';

        $host = config('database.connections.mysql.host', '127.0.0.1');
        $user = config('database.connections.mysql.username', 'root');
        $pass = config('database.connections.mysql.password', '');

        $badar = new PDO("mysql:host={$host};dbname=pms_badar;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false,
        ]);

        $tables = [
            'gate_pass_requests' => ['id', 'parent_gatepass_id', 'parent_gatepass_number', 'company_id', 'stock_out_id', 'user_id', 'department_id', 'request_number', 'request_date', 'type', 'return_type', 'purpose', 'from_location', 'to_location', 'vehicle_number', 'driver_name', 'expected_return_date', 'status', 'qr_code', 'hod_id', 'store_id', 'security_id', 'remarks', 'hod_remarks', 'store_remarks', 'security_remarks', 'deleted_at', 'created_at', 'updated_at'],
            'gate_pass_items' => ['id', 'gate_pass_request_id', 'product_id', 'item_name', 'quantity', 'returned_quantity', 'settled_quantity', 'unit', 'serial_number', 'asset_tag', 'condition', 'remarks', 'created_at', 'updated_at'],
            'gate_pass_returns' => ['id', 'company_id', 'return_number', 'parent_gatepass_id', 'parent_gatepass_number', 'returned_at', 'received_by', 'remarks', 'created_at', 'updated_at', 'deleted_at'],
            'gate_pass_item_returns' => ['id', 'return_id', 'gate_pass_request_id', 'gate_pass_item_id', 'inventory_return_id', 'user_id', 'quantity', 'type', 'status', 'remarks', 'settlement_note', 'created_at', 'updated_at'],
            'gate_pass_approval_logs' => ['id', 'gate_pass_request_id', 'user_id', 'action', 'remarks', 'ip_address', 'created_at', 'updated_at'],
            'gate_pass_attachments' => ['id', 'gate_pass_request_id', 'file_name', 'hash_name', 'size', 'external_link', 'created_at', 'updated_at'],
        ];

        foreach ($tables as $table => $cols) {
            $stmt = $badar->query("SELECT * FROM `{$table}`{$limitSql}");
            $batch = [];
            $count = 0;
            while ($row = $stmt->fetch()) {
                $item = [];
                foreach ($cols as $c) {
                    $item[$c] = $row[$c] ?? null;
                }
                $batch[] = $item;
                $count++;
                if (count($batch) >= 500) {
                    DB::table($table)->upsert($batch, ['id'], array_diff($cols, ['id']));
                    $batch = [];
                }
            }
            if (!empty($batch)) {
                DB::table($table)->upsert($batch, ['id'], array_diff($cols, ['id']));
            }
            $this->info("Synced {$table}: {$count}");
        }

        return self::SUCCESS;
    }
}
