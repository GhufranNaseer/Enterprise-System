<?php

namespace App\Modules\HR\Attendance\Models;

use App\Models\User;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Attendance extends Model
{
    protected $fillable = [
        'user_id',
        'added_by',
        'shift_id',
        'clock_in_time',
        'clock_out_time',
        'shift_start_time',
        'shift_end_time',
        'clock_in_ip',
        'clock_out_ip',
        'working_from',
        'work_from_type',
        'source',
        'late',
        'half_day',
        'overwrite_attendance',
        'latitude',
        'longitude',
        'edit_reason',
    ];

    protected function casts(): array
    {
        return [
            'clock_in_time' => 'datetime',
            'clock_out_time' => 'datetime',
            'shift_start_time' => 'datetime',
            'shift_end_time' => 'datetime',
            'late' => 'boolean',
            'half_day' => 'boolean',
            'overwrite_attendance' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(Shift::class, 'shift_id');
    }
}
