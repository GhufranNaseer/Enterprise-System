<?php

namespace App\Modules\HR\Shifts\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Shifts\Models\ShiftSchedule;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShiftRosterController extends Controller
{
    public function assign(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'date' => ['required', 'date'],
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'remarks' => ['nullable', 'string', 'max:500'],
        ]);

        $dateStr = Carbon::parse($validated['date'])->format('Y-m-d');

        if (empty($validated['shift_id'])) {
            ShiftSchedule::where('user_id', $validated['user_id'])->whereDate('date', $dateStr)->delete();
            return back()->with('success', 'Shift schedule reset to default shift.');
        }

        ShiftSchedule::updateOrCreate(
            ['user_id' => $validated['user_id'], 'date' => $dateStr],
            [
                'shift_id' => $validated['shift_id'],
                'added_by' => $request->user()?->id,
                'remarks' => $validated['remarks'] ?? null,
            ]
        );

        return back()->with('success', 'Shift schedule assigned.');
    }

    public function bulkAssign(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);

        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'shift_id' => ['required', 'integer', 'exists:shifts,id'],
            'assign_by' => ['nullable', 'in:date_range,month'],
            'start_date' => ['required_unless:assign_by,month', 'nullable', 'date'],
            'end_date' => ['required_unless:assign_by,month', 'nullable', 'date'],
            'month' => ['nullable', 'integer', 'min:1', 'max:12'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'skip_holidays' => ['boolean'],
            'remarks' => ['nullable', 'string', 'max:500'],
        ]);

        $assignBy = $validated['assign_by'] ?? 'date_range';
        if ($assignBy === 'month') {
            $m = (int) ($validated['month'] ?? now()->month);
            $y = (int) ($validated['year'] ?? now()->year);
            $start = Carbon::create($y, $m, 1)->startOfDay();
            $end = $start->copy()->endOfMonth()->startOfDay();
        } else {
            $start = Carbon::parse($validated['start_date'])->startOfDay();
            $end = Carbon::parse($validated['end_date'])->startOfDay();
            if ($end->lt($start)) {
                return back()->withErrors(['end_date' => 'End date must be on or after start date.']);
            }
        }

        if ($start->diffInDays($end) > 62) {
            return back()->withErrors(['end_date' => 'Bulk shift roster range cannot exceed 62 days.']);
        }

        $skipHolidays = (bool) ($validated['skip_holidays'] ?? true);
        $holidayDates = $skipHolidays
            ? Holiday::whereBetween('date', [$start->toDateString(), $end->toDateString()])
                ->pluck('date')
                ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
                ->flip()
                ->all()
            : [];

        $count = 0;
        $actorId = $request->user()?->id;

        DB::transaction(function () use ($validated, $start, $end, $holidayDates, $actorId, &$count) {
            $period = CarbonPeriod::create($start, $end);
            foreach ($validated['user_ids'] as $uid) {
                foreach ($period as $date) {
                    $dateStr = $date->format('Y-m-d');
                    if (isset($holidayDates[$dateStr])) {
                        continue;
                    }
                    ShiftSchedule::updateOrCreate(
                        ['user_id' => $uid, 'date' => $dateStr],
                        [
                            'shift_id' => $validated['shift_id'],
                            'added_by' => $actorId,
                            'remarks' => $validated['remarks'] ?? null,
                        ]
                    );
                    $count++;
                }
            }
        });

        return back()->with('success', "Assigned shift roster across {$count} employee-day slots.");
    }

    public function destroy(Request $request, ShiftSchedule $schedule): RedirectResponse
    {
        $this->authorizeManage($request);
        $schedule->delete();

        return back()->with('success', 'Shift schedule override removed.');
    }

    private function authorizeManage(Request $request): void
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_employee_shifts') !== 'all') {
            abort(403, 'You do not have permission to manage shift rosters.');
        }
    }
}
