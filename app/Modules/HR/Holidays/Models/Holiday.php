<?php

namespace App\Modules\HR\Holidays\Models;

use Illuminate\Database\Eloquent\Model;

class Holiday extends Model
{
    protected $fillable = ['date', 'occasion', 'holiday_type', 'event_id', 'added_by'];

    protected function casts(): array
    {
        return ['date' => 'date'];
    }
}
