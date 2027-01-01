<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\NotificationSetting;
use App\Modules\Core\Settings\Models\SmtpSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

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
