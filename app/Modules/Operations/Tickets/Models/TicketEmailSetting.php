<?php

namespace App\Modules\Operations\Tickets\Models;

use Illuminate\Database\Eloquent\Model;

class TicketEmailSetting extends Model
{
    protected $fillable = [
        'company_id', 'mail_username', 'mail_password', 'mail_from_name', 'mail_from_email',
        'imap_host', 'imap_port', 'imap_encryption', 'status', 'verified', 'sync_interval',
    ];

    protected $casts = ['status' => 'boolean', 'verified' => 'boolean'];
}
