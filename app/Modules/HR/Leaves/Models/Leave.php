<?php

namespace App\Modules\HR\Leaves\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Leave extends Model
{
    protected $fillable = [
        'user_id',
        'leave_type_id',
        'group_token',
        'duration',
        'half_day_type',
        'leave_date',
        'reason',
        'status',
        'paid',
        'approve_reason',
        'reject_reason',
        'manager_status_permission',
        'approved_by',
        'approved_at',
        'added_by',
    ];

    protected function casts(): array
    {
        return [
            'leave_date' => 'date',
            'paid' => 'boolean',
            'approved_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function leaveType(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class, 'leave_type_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(LeaveAttachment::class, 'leave_id');
    }
}
