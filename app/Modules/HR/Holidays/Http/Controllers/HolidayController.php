<?php

namespace App\Modules\HR\Holidays\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\HR\Holidays\Models\Holiday;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class HolidayController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $viewScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_holiday');
        if ($viewScope === 'none') {
            abort(403, 'You do not have permission to view holidays.');
        }

        $now = Carbon::now('Asia/Karachi');
        $availableYears = Holiday::query()
            ->select('date')
            ->get()
            ->map(fn (Holiday $h) => $h->date ? (int) $h->date->format('Y') : null)
            ->filter()
            ->push((int) $now->year)
            ->unique()
            ->sort()
            ->values()
            ->all();

        $yearParam = (string) $request->query('year', (string) $now->year);
        $year = ($yearParam !== 'all' && is_numeric($yearParam)) ? (int) $yearParam : null;
        $monthParam = (string) $request->query('month', 'all');
        $month = ($monthParam !== 'all' && is_numeric($monthParam)) ? (int) $monthParam : null;
        $search = trim((string) $request->query('search', ''));

        $query = Holiday::query()->orderBy('date');

        if ($viewScope === 'added' && $actor) {
            $query->where('added_by', $actor->id);
        }
        if ($year) {
            $query->whereBetween('date', ["{$year}-01-01", "{$year}-12-31"]);
        }
        if ($month && $year) {
            $mStart = Carbon::create($year, $month, 1)->startOfMonth()->toDateString();
            $mEnd = Carbon::create($year, $month, 1)->endOfMonth()->toDateString();
            $query->whereBetween('date', [$mStart, $mEnd]);
        }
        if ($search !== '') {
            $query->where(fn ($q) => $q->where('occasion', 'like', "%{$search}%")->orWhere('holiday_type', 'like', "%{$search}%"));
        }

        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_holiday');
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_holiday');
        $dateFormat = CompanySetting::first()?->date_format ?: 'd M Y';

        $holidays = $query->get()->map(fn (Holiday $h) => [
            'id' => $h->id,
            'date' => $h->date?->format('Y-m-d') ?? '',
            'date_label' => $h->date?->format($dateFormat) ?? '—',
            'month_label' => $h->date?->format('F Y') ?? 'Other',
            'month_num' => $h->date ? (int) $h->date->format('n') : 1,
            'day' => $h->date?->format('l') ?? '—',
            'is_upcoming' => $h->date ? $h->date->format('Y-m-d') >= $now->format('Y-m-d') : false,
            'occasion' => $h->occasion,
            'holiday_type' => $h->holiday_type ?: 'Gazetted',
            'can_edit' => $isSuper || $editScope === 'all' || ($editScope === 'added' && (int) $h->added_by === (int) $actor?->id),
            'can_delete' => $isSuper || $deleteScope === 'all' || ($deleteScope === 'added' && (int) $h->added_by === (int) $actor?->id),
        ])->values()->all();

        return Inertia::render('HR/Holidays/Index', [
            'holidays' => $holidays,
            'availableYears' => fn () => $availableYears,
            'filters' => [
                'year' => $year ? (string) $year : 'all',
                'month' => $month ? (string) $month : 'all',
                'search' => $search,
            ],
            'can' => [
                'add' => $isSuper || PermissionScope::permission($actor, 'add_holiday') !== 'none',
                'edit' => $editScope !== 'none',
                'delete' => $deleteScope !== 'none',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_holiday') === 'none') {
            abort(403, 'You do not have permission to add holidays.');
        }

        $validated = $request->validate([
            'date' => ['required', 'date'],
            'occasion' => ['required', 'string', 'max:180'],
            'holiday_type' => ['nullable', 'string', 'max:40'],
        ]);

        Holiday::create([
            'date' => Carbon::parse($validated['date'])->format('Y-m-d'),
            'occasion' => trim($validated['occasion']),
            'holiday_type' => $validated['holiday_type'] ?: 'Gazetted',
            'added_by' => $actor?->id,
        ]);

        return back()->with('success', 'Holiday added successfully.');
    }

    public function update(Request $request, Holiday $holiday): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_holiday');

        if ($editScope === 'none' || ($editScope === 'added' && (int) $holiday->added_by !== (int) $actor?->id)) {
            abort(403, 'You do not have permission to edit this holiday.');
        }

        $validated = $request->validate([
            'date' => ['required', 'date'],
            'occasion' => ['required', 'string', 'max:180'],
            'holiday_type' => ['nullable', 'string', 'max:40'],
        ]);

        $holiday->update([
            'date' => Carbon::parse($validated['date'])->format('Y-m-d'),
            'occasion' => trim($validated['occasion']),
            'holiday_type' => $validated['holiday_type'] ?: 'Gazetted',
        ]);

        return back()->with('success', 'Holiday updated successfully.');
    }

    public function markDefaults(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_holiday') === 'none') {
            abort(403, 'You do not have permission to mark default holidays.');
        }

        $validated = $request->validate([
            'year' => ['required', 'integer', 'min:2020', 'max:2100'],
            'weekdays' => ['required', 'array', 'min:1'],
            'weekdays.*' => ['integer', 'min:0', 'max:6'], // Carbon dayOfWeek: 0=Sunday .. 6=Saturday
            'occasion' => ['nullable', 'string', 'max:180'],
        ]);

        $year = (int) $validated['year'];
        $weekdays = array_values(array_unique(array_map('intval', $validated['weekdays'])));
        $occasionBase = trim((string) ($validated['occasion'] ?? ''));

        $existingDates = Holiday::whereBetween('date', ["{$year}-01-01", "{$year}-12-31"])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->flip()
            ->all();

        $created = 0;
        DB::transaction(function () use ($year, $weekdays, $occasionBase, $existingDates, $actor, &$created) {
            $period = CarbonPeriod::create("{$year}-01-01", "{$year}-12-31");
            foreach ($period as $date) {
                $dateStr = $date->format('Y-m-d');
                if (isset($existingDates[$dateStr])) {
                    continue;
                }
                if (in_array($date->dayOfWeek, $weekdays, true)) {
                    Holiday::create([
                        'date' => $dateStr,
                        'occasion' => $occasionBase !== '' ? $occasionBase : ($date->format('l') . ' Weekly Off'),
                        'holiday_type' => 'Weekly Off',
                        'added_by' => $actor?->id,
                    ]);
                    $created++;
                }
            }
        });

        return back()->with('success', "Marked {$created} default weekly holidays for {$year} (existing holiday dates skipped).");
    }

    public function destroy(Request $request, Holiday $holiday): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_holiday');

        if ($deleteScope === 'none' || ($deleteScope === 'added' && (int) $holiday->added_by !== (int) $actor?->id)) {
            abort(403, 'You do not have permission to delete this holiday.');
        }

        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
