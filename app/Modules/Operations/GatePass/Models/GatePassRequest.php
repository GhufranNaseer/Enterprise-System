<?php

namespace App\Modules\Operations\GatePass\Models;

use App\Models\User;
use App\Modules\HR\Employees\Models\Department;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class GatePassRequest extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'parent_gatepass_id', 'parent_gatepass_number', 'company_id', 'stock_out_id',
        'user_id', 'department_id', 'request_number', 'request_date', 'type', 'return_type',
        'purpose', 'from_location', 'to_location', 'vehicle_number', 'driver_name',
        'expected_return_date', 'status', 'qr_code', 'hod_id', 'store_id', 'security_id',
        'remarks', 'hod_remarks', 'store_remarks', 'security_remarks',
    ];

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(GatePassItem::class, 'gate_pass_request_id');
    }

    public function approvalLogs(): HasMany
    {
        return $this->hasMany(GatePassApprovalLog::class, 'gate_pass_request_id')->orderByDesc('created_at');
    }

    public function returns(): HasMany
    {
        return $this->hasMany(GatePassReturn::class, 'parent_gatepass_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(GatePassAttachment::class, 'gate_pass_request_id');
    }
}
