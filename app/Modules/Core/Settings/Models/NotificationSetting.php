<?php

namespace App\Modules\Core\Settings\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationSetting extends Model
{
    protected $table = 'email_notification_settings';

    protected $fillable = [
        'setting_name',
        'slug',
        'send_email',
        'send_push',
    ];

    protected function casts(): array
    {
        return [
            'send_email' => 'boolean',
            'send_push' => 'boolean',
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function defaultEvents(): array
    {
        return [
            'new-leave-application' => 'New Leave Application',
            'leave-status-updated' => 'Leave Approved / Pre-Approved / Rejected',
            'shift-change-request' => 'Employee Shift Change Request & Decision',
            'new-notice' => 'New Notice Board Announcement',
            'attendance-reminder' => 'Attendance Clock-In Reminder',
            'monthly-attendance-report' => 'Monthly Attendance Report',
        ];
    }
}
