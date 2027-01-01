<?php

namespace App\Http\Middleware;

use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\Core\Settings\Models\ModuleSetting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        if ($user) {
            $user->loadMissing(['employee.department:id,name', 'roles:id,name,display_name']);
        }

        $effectiveRole = $user ? PermissionScope::effectiveRole($user) : null;
        $activeScopes = $user
            ? array_filter(PermissionScope::allScopesFor($user), fn (string $s) => $s !== 'none')
            : [];

        return [
            ...parent::share($request),
            'app' => [
                'name' => ($cs = CompanySetting::first())?->company_name ?: config('app.name', 'Badar Expo ERP'),
                'logo_url' => $cs?->logo ? asset('storage/' . $cs->logo) : null,
                'date_format' => $cs?->date_format ?: 'd-m-Y',
                'time_format' => $cs?->time_format ?: 'h:i a',
                'currency_symbol' => $cs?->currency_symbol ?: 'Rs.',
                'disabled_modules' => fn () => $user
                    ? ModuleSetting::where('type', PermissionScope::isSuperAdmin($user) ? 'admin' : ($user->hasRole('client') ? 'client' : 'employee'))
                        ->where('is_active', false)
                        ->pluck('module_name')
                        ->values()
                        ->all()
                    : [],
            ],
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email ?? '',
                    'role' => $effectiveRole?->name ?? 'employee',
                    'role_label' => $effectiveRole?->display_name ?? ucwords(str_replace(['_', '-'], ' ', $effectiveRole?->name ?? 'Employee')),
                    'roles' => $user->roles->pluck('name')->values()->all(),
                    'is_super_admin' => PermissionScope::isSuperAdmin($user),
                    'customised_permissions' => (bool) $user->customised_permissions,
                    'permissions' => array_keys($activeScopes),
                    'permission_scopes' => $activeScopes,
                    'initials' => $user->initials,
                    'image_url' => $user->image_url,
                    'department' => $user->employee?->department?->name ?? 'General',
                    'employee_id' => $user->employee?->id,
                ] : null,
            ],
            'notifications' => fn () => $user ? [
                'unread_count' => $user->unreadNotifications()->count(),
                'items' => $user->notifications()->latest()->limit(10)->get()->map(fn ($n) => [
                    'id' => $n->id,
                    'title' => $n->data['title'] ?? 'Notification',
                    'body' => $n->data['body'] ?? '',
                    'url' => $n->data['url'] ?? '/dashboard',
                    'unread' => $n->read_at === null,
                    'time' => $n->created_at?->diffForHumans() ?? 'Just now',
                ])->values()->all(),
            ] : ['unread_count' => 0, 'items' => []],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
