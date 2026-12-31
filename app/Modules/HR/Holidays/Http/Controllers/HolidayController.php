<?php

namespace App\Modules\HR\Holidays\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Holidays\Models\Holiday;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HolidayController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        if (PermissionScope::permission($actor, 'view_holiday') === 'none') {
            abort(403, 'You do not have permission to view holidays.');
        }

        $holidays = Holiday::orderBy('date')->get()->map(fn (Holiday $h) => [
            'id' => $h->id,
            'date' => $h->date?->format('Y-m-d') ?? '',
            'date_label' => $h->date?->format('d M Y') ?? '—',
            'day' => $h->date?->format('l') ?? '—',
            'occasion' => $h->occasion,
            'holiday_type' => $h->holiday_type ?: 'General',
        ]);

        return Inertia::render('HR/Holidays/Index', [
            'holidays' => $holidays,
            'can' => [
                'add' => PermissionScope::permission($actor, 'add_holiday') !== 'none',
                'delete' => PermissionScope::permission($actor, 'delete_holiday') !== 'none',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'add_holiday') === 'none') {
            abort(403, 'You do not have permission to add holidays.');
        }

        $validated = $request->validate([
            'date' => 'required|date',
            'occasion' => 'required|string|max:180',
            'holiday_type' => 'nullable|string|max:40',
        ]);

        Holiday::create($validated);

        return back()->with('success', 'Holiday added successfully.');
    }

    public function destroy(Request $request, Holiday $holiday): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'delete_holiday') === 'none') {
            abort(403, 'You do not have permission to delete holidays.');
        }

        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
