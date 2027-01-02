<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Operations\Tickets\Models\Ticket;
use App\Modules\Operations\Tickets\Models\TicketEmailSetting;
use App\Modules\Operations\Tickets\Models\TicketReply;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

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

        $port = $setting->imap_port ?: '993';
        $enc = $setting->imap_encryption ?: 'ssl';
        $mailbox = "{{$setting->imap_host}:{$port}/imap/{$enc}}INBOX";

        $inbox = @imap_open($mailbox, $setting->mail_username, (string) $setting->mail_password);
        if (!$inbox) {
            $this->error('IMAP connection failed: ' . imap_last_error());
            return self::FAILURE;
        }

        $emails = imap_search($inbox, 'UNSEEN') ?: [];
        $count = 0;
        foreach (array_slice($emails, 0, 20) as $num) {
            $header = imap_headerinfo($inbox, $num);
            $subject = $header->subject ?? 'Email Support Ticket';
            $fromEmail = $header->from[0]->mailbox . '@' . $header->from[0]->host;
            $body = imap_fetchbody($inbox, $num, '1') ?: '';

            $user = User::where('email', $fromEmail)->first();
            $ticket = Ticket::create([
                'hash' => Str::random(16),
                'ticket_number' => 'TKT-' . strtoupper(Str::random(6)),
                'user_id' => $user?->id,
                'subject' => mb_substr($subject, 0, 250),
                'status' => 'open',
                'priority' => 'medium',
            ]);
            TicketReply::create([
                'ticket_id' => $ticket->id,
                'user_id' => $user?->id,
                'message' => $body,
                'imap_message_id' => $header->message_id ?? null,
            ]);
            $count++;
        }

        imap_close($inbox);
        $this->info("Synced {$count} IMAP emails into tickets.");
        return self::SUCCESS;
    }
}
