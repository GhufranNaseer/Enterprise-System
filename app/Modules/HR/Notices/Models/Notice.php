<?php

namespace App\Modules\HR\Notices\Models;

use App\Models\User;
use App\Modules\HR\Employees\Models\Department;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Notice extends Model
{
    protected $table = 'notices';

    protected $fillable = [
        'heading',
        'description',
        'to',
        'department_id',
        'added_by',
    ];

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'added_by');
    }

    public function views(): HasMany
    {
        return $this->hasMany(NoticeView::class, 'notice_id');
    }
}
