<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use PDO;

class SyncBadarexpoTickets extends Command
{
    protected $signature = 'tickets:sync-badarexpo {--limit=0 : Max rows to sync per table (0 = all)}';
    protected $description = 'Sync all 10 Tickets module tables from pms_badar into pms_revemp';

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

        $simpleTables = [
            'ticket_types' => ['id', 'company_id', 'type', 'created_at', 'updated_at'],
            'ticket_channels' => ['id', 'company_id', 'channel_name', 'created_at', 'updated_at'],
            'ticket_groups' => ['id', 'company_id', 'group_name', 'created_at', 'updated_at'],
            'ticket_agent_groups' => ['id', 'company_id', 'agent_id', 'group_id', 'status', 'added_by', 'last_updated_by', 'created_at', 'updated_at'],
            'ticket_reply_templates' => ['id', 'company_id', 'reply_heading', 'reply_text', 'created_at', 'updated_at'],
            'ticket_email_settings' => ['id', 'company_id', 'mail_username', 'mail_password', 'mail_from_name', 'mail_from_email', 'imap_host', 'imap_port', 'imap_encryption', 'status', 'verified', 'sync_interval', 'created_at', 'updated_at'],
            'ticket_custom_forms' => ['id', 'company_id', 'custom_fields_id', 'field_display_name', 'field_name', 'field_type', 'field_order', 'status', 'required', 'created_at', 'updated_at'],
            'tickets' => ['id', 'hash', 'ticket_number', 'company_id', 'user_id', 'subject', 'status', 'priority', 'agent_id', 'agent_assigned_by', 'channel_id', 'type_id', 'group_id', 'close_date', 'mobile', 'country_id', 'added_by', 'last_updated_by', 'deleted_at', 'created_at', 'updated_at'],
            'ticket_replies' => ['id', 'ticket_id', 'user_id', 'message', 'imap_message_id', 'imap_message_uid', 'imap_in_reply_to', 'deleted_at', 'created_at', 'updated_at'],
            'ticket_files' => ['id', 'user_id', 'ticket_reply_id', 'filename', 'description', 'google_url', 'hashname', 'size', 'dropbox_link', 'external_link', 'external_link_name', 'created_at', 'updated_at'],
        ];

        foreach ($simpleTables as $table => $cols) {
            $stmt = $badar->query("SELECT * FROM `{$table}`{$limitSql}");
            $batch = [];
            $count = 0;
            while ($row = $stmt->fetch()) {
                $item = [];
                foreach ($cols as $c) {
                    $item[$c] = $row[$c] ?? null;
                }
                if ($table === 'ticket_replies' && $item['message'] === null) {
                    $item['message'] = '';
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
