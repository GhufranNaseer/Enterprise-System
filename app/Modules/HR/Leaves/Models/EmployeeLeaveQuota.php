<?php

namespace App\Modules\HR\Leaves\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeLeaveQuota extends Model
{
    protected $fillable = ['user_id', 'leave_type_id', 'allocated_days'];

    protected function casts(): array
    {
        return ['allocated_days' => 'decimal:2'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function leaveType(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class, 'leave_type_id');
    }
}
