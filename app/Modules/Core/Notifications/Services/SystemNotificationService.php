<?php

namespace App\Modules\Core\Notifications\Services;

use App\Models\User;
use App\Modules\Core\Settings\Models\NotificationSetting;
use App\Modules\Core\Settings\Models\SmtpSetting;
use App\Notifications\ErpNotification;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Notification;

class SystemNotificationService
{
    /**
     * @param  iterable<int, User>  $recipients
     */
    public function notifyUsers(
        iterable $recipients,
        string $eventSlug,
        string $title,
        string $body,
        string $url = '/dashboard'
    ): void {
        $users = collect($recipients)->filter(fn ($u) => $u instanceof User)->unique('id')->values();
        if ($users->isEmpty()) {
            return;
        }

        $setting = NotificationSetting::where('slug', $eventSlug)->first();
        $sendPush = $setting ? (bool) $setting->send_push : true;
        $sendEmail = $setting ? (bool) $setting->send_email : true;

        $smtp = SmtpSetting::first();
        $mailEnabled = $sendEmail && $smtp && $smtp->verified;

        if ($mailEnabled) {
            $this->applySmtpConfig($smtp);
        }

        $channels = [];
        if ($sendPush) {
            $channels[] = 'database';
        }
        if ($mailEnabled) {
            $channels[] = 'mail';
        }

        if (empty($channels)) {
            return;
        }

        Notification::send($users, new ErpNotification($title, $body, $url, $eventSlug, $channels));
    }

    private function applySmtpConfig(SmtpSetting $smtp): void
    {
        Config::set('mail.default', $smtp->mail_driver ?: 'smtp');
        Config::set('mail.mailers.smtp.host', $smtp->mail_host);
        Config::set('mail.mailers.smtp.port', (int) $smtp->mail_port);
        Config::set('mail.mailers.smtp.username', $smtp->mail_username);
        if (!empty($smtp->mail_password)) {
            Config::set('mail.mailers.smtp.password', $smtp->mail_password);
        }
        Config::set('mail.mailers.smtp.encryption', $smtp->mail_encryption === 'none' ? null : $smtp->mail_encryption);
        Config::set('mail.from.address', $smtp->mail_from_email);
        Config::set('mail.from.name', $smtp->mail_from_name);
    }
}
