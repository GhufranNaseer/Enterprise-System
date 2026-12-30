<?php

namespace App\Modules\HR\Leaves\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LeaveType extends Model
{
    protected $fillable = [
        'name',
        'badge_code',
        'color',
        'annual_quota',
        'paid',
        'monthly_limit',
        'show_in_report_grid',
        'show_in_report_csv',
        'show_counter_on_create',
        'effective_after',
        'effective_type',
        'unused_leave',
        'encashed',
        'allowed_probation',
        'allowed_notice',
        'gender',
        'marital_status',
        'department',
        'designation',
        'role',
    ];

    protected function casts(): array
    {
        return [
            'paid' => 'boolean',
            'show_in_report_grid' => 'boolean',
            'show_in_report_csv' => 'boolean',
            'show_counter_on_create' => 'boolean',
            'encashed' => 'boolean',
            'allowed_probation' => 'boolean',
            'allowed_notice' => 'boolean',
            'gender' => 'array',
            'marital_status' => 'array',
            'department' => 'array',
            'designation' => 'array',
            'role' => 'array',
        ];
    }

    public function leaves(): HasMany
    {
        return $this->hasMany(Leave::class, 'leave_type_id');
    }

    public function quotas(): HasMany
    {
        return $this->hasMany(EmployeeLeaveQuota::class, 'leave_type_id');
    }
}
