<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $flag = (string) $request->query('flag', 'all'); // all | late | half_day
        $date = (string) $request->query('date', '');
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $query = Attendance::query()
            ->with(['user:id,name', 'shift:id,name,short_code,office_start_time,office_end_time,late_mark_duration']);

        if ($search !== '') {
            $query->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
        }

        if ($flag === 'late') {
            $query->where('late', true);
        } elseif ($flag === 'half_day') {
            $query->where('half_day', true);
        }

        if ($date !== '') {
            $query->whereDate('clock_in_time', $date);
        }

        $records = $query->orderByDesc('clock_in_time')->paginate($perPage)->withQueryString()->through(fn (Attendance $a) => [
            'id' => $a->id,
            'employee' => $a->user?->name ?? 'Unknown',
            'shift' => $a->shift?->name ?? '—',
            'date' => $a->clock_in_time?->format('d M Y') ?? '—',
            'clock_in' => $a->clock_in_time?->format('H:i') ?? '—',
            'clock_out' => $a->clock_out_time?->format('H:i') ?? '—',
            'working_from' => $a->working_from ?: ($a->work_from_type ?: 'office'),
            'source' => $a->source ?: 'system',
            'late' => (bool) $a->late,
            'half_day' => (bool) $a->half_day,
        ]);

        $setting = AttendanceSetting::with('defaultShift:id,name,office_start_time,office_end_time,late_mark_duration')->first();

        return Inertia::render('HR/Attendance/Index', [
            'records' => $records,
            'stats' => [
                'total' => Attendance::count(),
                'late' => Attendance::where('late', true)->count(),
                'half_day' => Attendance::where('half_day', true)->count(),
                'latest_date' => Attendance::max('clock_in_time')
                    ? date('d M Y', strtotime((string) Attendance::max('clock_in_time')))
                    : '—',
            ],
            'filters' => [
                'search' => $search,
                'flag' => $flag,
                'date' => $date,
                'per_page' => $perPage,
            ],
            'policyNotice' => $setting && $setting->defaultShift
                ? [
                    'settings_end' => $setting->office_end_time,
                    'settings_grace' => $setting->late_mark_duration,
                    'shift_name' => $setting->defaultShift->name,
                    'shift_end' => $setting->defaultShift->office_end_time,
                    'shift_grace' => $setting->defaultShift->late_mark_duration,
                ]
                : null,
        ]);
    }
}
