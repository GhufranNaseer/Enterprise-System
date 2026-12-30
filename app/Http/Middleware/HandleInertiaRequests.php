<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Shared props available to every Inertia React page.
     * Phase 1 uses clearly marked demo metadata only (no live DB mutations).
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'app' => [
                'name' => config('app.name', 'Badar Expo ERP'),
                'environment' => 'Phase 1 UI Preview',
                'isDemoMode' => true,
            ],
            'auth' => [
                'user' => [
                    'id' => 1,
                    'name' => 'Muhammad Uzair Baig',
                    'email' => 'uzair@badarexposolutions.com',
                    'role' => 'Operations Director',
                    'initials' => 'UB',
                    'department' => 'Executive & Systems',
                ],
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
