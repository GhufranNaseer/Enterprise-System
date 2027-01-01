<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\NotificationSetting;
use App\Modules\Core\Settings\Models\SmtpSetting;
use App\Notifications\ErpNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Notification;

class SmtpAndNotificationSettingController extends Controller
{
    public function updateSmtp(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'mail_driver' => ['required', 'in:smtp,sendmail,log'],
            'mail_host' => ['nullable', 'string', 'max:150'],
            'mail_port' => ['required', 'string', 'max:10'],
            'mail_username' => ['nullable', 'string', 'max:150'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_name' => ['required', 'string', 'max:150'],
            'mail_from_email' => ['required', 'email', 'max:150'],
            'mail_encryption' => ['required', 'in:tls,ssl,none'],
            'verified' => ['boolean'],
        ]);

        $smtp = SmtpSetting::firstOrNew([]);
        $payload = $validated;
        if (empty($payload['mail_password'])) {
            unset($payload['mail_password']);
        }
        $smtp->fill($payload);
        $smtp->save();

        return back()->with('success', 'SMTP / Email settings saved.');
    }

    public function sendTestEmail(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'test_email' => ['required', 'email', 'max:150'],
        ]);

        $smtp = SmtpSetting::first();
        if ($smtp) {
            Config::set('mail.default', $smtp->mail_driver ?: 'smtp');
            if ($smtp->mail_host) {
                Config::set('mail.mailers.smtp.host', $smtp->mail_host);
            }
            Config::set('mail.mailers.smtp.port', (int) ($smtp->mail_port ?: 587));
            if ($smtp->mail_username) {
                Config::set('mail.mailers.smtp.username', $smtp->mail_username);
            }
            if (!empty($smtp->mail_password)) {
                Config::set('mail.mailers.smtp.password', $smtp->mail_password);
            }
            Config::set('mail.mailers.smtp.encryption', $smtp->mail_encryption === 'none' ? null : $smtp->mail_encryption);
            Config::set('mail.from.address', $smtp->mail_from_email);
            Config::set('mail.from.name', $smtp->mail_from_name);
        }

        try {
            Notification::route('mail', $validated['test_email'])->notify(
                new ErpNotification(
                    'SMTP Test Email — Badar Expo ERP',
                    'Your SMTP configuration is working properly.',
                    '/settings?tab=smtp',
                    'smtp-test',
                    ['mail']
                )
            );

            if ($smtp && !$smtp->verified) {
                $smtp->update(['verified' => true]);
            }

            return back()->with('success', "Test email sent to {$validated['test_email']}.");
        } catch (\Throwable $e) {
            return back()->withErrors(['test_email' => 'Failed to send test email: ' . $e->getMessage()]);
        }
    }

    public function updateNotifications(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'events' => ['required', 'array'],
            'events.*.slug' => ['required', 'string', 'max:80'],
            'events.*.setting_name' => ['required', 'string', 'max:150'],
            'events.*.send_email' => ['required', 'boolean'],
            'events.*.send_push' => ['required', 'boolean'],
        ]);

        foreach ($validated['events'] as $ev) {
            NotificationSetting::updateOrCreate(
                ['slug' => $ev['slug']],
                [
                    'setting_name' => $ev['setting_name'],
                    'send_email' => (bool) $ev['send_email'],
                    'send_push' => (bool) $ev['send_push'],
                ]
            );
        }

        return back()->with('success', 'Notification channel preferences saved.');
    }

    private function authorizeManage(Request $request): void
    {
        $actor = $request->user();
        $allowed = PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_company_setting') === 'all';

        if (!$allowed) {
            abort(403, 'You do not have permission to manage SMTP or notification settings.');
        }
    }
}
