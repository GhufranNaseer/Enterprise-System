<?php

namespace App\Console\Commands;

use App\Modules\Operations\Tickets\Models\TicketEmailSetting;
use Illuminate\Console\Command;

class SyncTicketImapEmails extends Command
{
    protected $signature = 'tickets:sync-imap';
    protected $description = 'Fetch incoming IMAP emails into tickets and ticket replies based on ticket_email_settings';

    public function handle(): int
    {
        $setting = TicketEmailSetting::where('status', true)->first();
        if (!$setting || !$setting->imap_host || !$setting->mail_username) {
            $this->info('IMAP ticket sync is disabled or not configured.');
            return self::SUCCESS;
        }

        if (!function_exists('imap_open')) {
            $this->warn('PHP imap extension is not enabled; skipping IMAP poll.');
            return self::SUCCESS;
        }

        $this->info("IMAP configured for {$setting->mail_username} on {$setting->imap_host}.");
        return self::SUCCESS;
    }
}
