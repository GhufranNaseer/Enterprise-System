<?php

namespace App\Modules\HR\Holidays\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\HR\Holidays\Models\Holiday;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HolidayController extends Controller
{
    public function index(): Response
    {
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
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'date' => 'required|date',
            'occasion' => 'required|string|max:180',
            'holiday_type' => 'nullable|string|max:40',
        ]);

        Holiday::create($validated);

        return back()->with('success', 'Holiday added successfully.');
    }

    public function destroy(Holiday $holiday): RedirectResponse
    {
        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
