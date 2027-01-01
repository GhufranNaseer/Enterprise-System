<?php

namespace App\Modules\HR\Employees\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Employee extends Model
{
    protected $fillable = [
        'user_id',
        'added_by',
        'employee_code',
        'department_id',
        'designation_id',
        'reporting_manager_id',
        'employment_type',
        'joining_date',
        'last_date',
        'date_of_birth',
        'probation_end_date',
        'notice_period_start_date',
        'notice_period_end_date',
        'contract_end_date',
        'internship_end_date',
        'marital_status',
        'marriage_anniversary_date',
        'hourly_rate',
        'address',
        'about_me',
        'slack_username',
        'extension_no',
        'cnic_passport',
        'father_husband_name',
        'skills',
    ];

    protected function casts(): array
    {
        return [
            'joining_date' => 'date',
            'last_date' => 'date',
            'date_of_birth' => 'date',
            'probation_end_date' => 'date',
            'notice_period_start_date' => 'date',
            'notice_period_end_date' => 'date',
            'contract_end_date' => 'date',
            'internship_end_date' => 'date',
            'marriage_anniversary_date' => 'date',
            'hourly_rate' => 'decimal:2',
            'skills' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function designation(): BelongsTo
    {
        return $this->belongsTo(Designation::class, 'designation_id');
    }

    public function reportingManager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporting_manager_id');
    }
}
