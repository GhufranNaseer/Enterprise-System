<?php

namespace App\Modules\Core\Settings\Models;

use Illuminate\Database\Eloquent\Model;

class CompanySetting extends Model
{
    protected $table = 'company_settings';

    protected $fillable = [
        'company_name',
        'company_email',
        'company_phone',
        'website',
        'timezone',
        'date_format',
        'time_format',
        'currency_code',
        'currency_symbol',
        'logo',
    ];
}
