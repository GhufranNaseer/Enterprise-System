<?php

namespace App\Models;

use App\Modules\HR\Employees\Models\Employee;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasFactory, HasRoles, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'status',
        'is_employee',
        'mobile',
        'gender',
        'salutation',
        'image',
        'locale',
        'country_id',
        'country_phonecode',
        'login_allowed',
        'email_notifications',
        'customised_permissions',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_employee' => 'boolean',
            'login_allowed' => 'boolean',
            'email_notifications' => 'boolean',
            'customised_permissions' => 'boolean',
        ];
    }

    public function permission(string $permissionName): string
    {
        return \App\Modules\Core\Models\PermissionScope::permission($this, $permissionName);
    }

    public function isMainAdmin(): bool
    {
        return (int) $this->id === 1;
    }

    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class, 'user_id');
    }

    public function getInitialsAttribute(): string
    {
        $parts = preg_split('/\s+/', trim($this->name)) ?: [];
        $letters = '';
        foreach (array_slice($parts, 0, 2) as $part) {
            $letters .= strtoupper(mb_substr($part, 0, 1));
        }
        return $letters !== '' ? $letters : 'U';
    }

    public function getImageUrlAttribute(): ?string
    {
        if ($this->image) {
            if (str_starts_with($this->image, 'http://') || str_starts_with($this->image, 'https://')) {
                return $this->image;
            }
            if (str_starts_with($this->image, 'avatars/')) {
                return asset('storage/' . $this->image);
            }
            // Legacy Worksuite avatars live in the reference app's public/user-uploads/avatar/
            $legacyBase = rtrim((string) config('app.legacy_avatar_url', ''), '/');
            if ($legacyBase !== '') {
                return $legacyBase . '/' . ltrim($this->image, '/');
            }
            if (file_exists(public_path('user-uploads/avatar/' . $this->image))) {
                return asset('user-uploads/avatar/' . $this->image);
            }
        }

        // Automatic email-based Gravatar lookup (falls back cleanly via 404 to initials when no public Gravatar exists)
        $email = strtolower(trim((string) ($this->email ?? '')));
        if ($email !== '') {
            $hash = md5($email);
            return "https://www.gravatar.com/avatar/{$hash}?s=200&d=404";
        }

        return null;
    }
}
