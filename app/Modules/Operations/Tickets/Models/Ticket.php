<?php

namespace App\Modules\Operations\Tickets\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Ticket extends Model
{
    use SoftDeletes;

    protected static function booted(): void
    {
        static::observe(\App\Modules\Operations\Tickets\Observers\TicketObserver::class);
    }

    protected $fillable = [
        'hash',
        'ticket_number',
        'company_id',
        'user_id',
        'subject',
        'status',
        'priority',
        'agent_id',
        'cc_users',
        'agent_assigned_by',
        'channel_id',
        'type_id',
        'group_id',
        'close_date',
        'mobile',
        'country_id',
        'added_by',
        'last_updated_by',
    ];

    protected $casts = [
        'close_date' => 'datetime',
        'cc_users' => 'array',
    ];

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(TicketChannel::class, 'channel_id');
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(TicketType::class, 'type_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(TicketGroup::class, 'group_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(TicketReply::class, 'ticket_id')->orderBy('created_at');
    }

    public function tags(): HasMany
    {
        return $this->hasMany(TicketTag::class, 'ticket_id')->with('tag');
    }
}
