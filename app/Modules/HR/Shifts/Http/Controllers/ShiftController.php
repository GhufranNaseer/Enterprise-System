<?php

namespace App\Modules\HR\Shifts\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Shifts\Models\Shift;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShiftController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $canManage = PermissionScope::permission($actor, 'manage_employee_shifts') === 'all';
        $canViewRoster = PermissionScope::permission($actor, 'view_shift_roster') !== 'none';
        if (!$canManage && !$canViewRoster) {
            abort(403, 'You do not have permission to view shifts.');
        }

        $shifts = Shift::orderBy('id')->get()->map(fn (Shift $s) => [
            'id' => $s->id,
            'name' => $s->name,
            'short_code' => $s->short_code ?? '—',
            'color' => $s->color,
            'office_start_time' => $s->office_start_time,
            'office_end_time' => $s->office_end_time,
            'halfday_mark_time' => $s->halfday_mark_time ?? '—',
            'late_mark_duration' => $s->late_mark_duration,
            'clockin_in_day' => $s->clockin_in_day,
            'office_open_days' => $s->office_open_days ?? [],
        ]);

        $setting = AttendanceSetting::first();

        return Inertia::render('HR/Shifts/Index', [
            'shifts' => $shifts,
            'attendanceSetting' => $setting ? [
                'office_start_time' => $setting->office_start_time,
                'office_end_time' => $setting->office_end_time,
                'late_mark_duration' => $setting->late_mark_duration,
                'late_mark_count_deduction' => $setting->late_mark_count_deduction,
                'half_day_count_deduction' => $setting->half_day_count_deduction,
                'default_shift_id' => $setting->default_shift_id,
            ] : null,
            'can' => [
                'manage' => $canManage,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'manage_employee_shifts') !== 'all') {
            abort(403, 'You do not have permission to create shifts.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'short_code' => 'nullable|string|max:10',
            'office_start_time' => 'required',
            'office_end_time' => 'required',
            'halfday_mark_time' => 'nullable',
            'late_mark_duration' => 'required|integer|min:0|max:240',
            'color' => 'nullable|string|max:20',
        ]);

        Shift::create([
            ...$validated,
            'color' => $validated['color'] ?? '#2563eb',
            'clockin_in_day' => 1,
        ]);

        return back()->with('success', 'Shift created successfully.');
    }
}
