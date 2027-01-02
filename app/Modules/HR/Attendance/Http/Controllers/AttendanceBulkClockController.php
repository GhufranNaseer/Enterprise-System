<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanyAddress;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Holidays\Models\Holiday;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveType;
use App\Modules\HR\Shifts\Models\Shift;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AttendanceBulkClockController extends Controller
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    public function bulkMark(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $addScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'add_attendance');
        if (!in_array($addScope, ['all', 'added'], true)) {
            abort(403, 'You do not have permission to bulk mark attendance.');
        }

        $validated = $request->validate([
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'mark_as' => ['nullable', 'in:attendance,leave'],
            'mark_by' => ['nullable', 'in:date_range,month'],
            'month' => ['nullable', 'integer', 'min:1', 'max:12'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'leave_type_id' => ['nullable', 'integer', 'exists:leave_types,id'],
            'leave_duration' => ['nullable', 'in:single,full day,half day'],
            'start_date' => ['required_unless:mark_by,month', 'nullable', 'date'],
            'end_date' => ['required_unless:mark_by,month', 'nullable', 'date'],
            'shift_id' => ['nullable', 'integer', 'exists:shifts,id'],
            'clock_in_time' => ['required_unless:mark_as,leave', 'nullable', 'date_format:H:i'],
            'clock_out_time' => ['nullable', 'date_format:H:i'],
            'working_from' => ['nullable', 'string', 'max:100'],
            'late' => ['boolean'],
            'half_day' => ['boolean'],
            'overwrite_attendance' => ['boolean'],
        ]);

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $markAs = $validated['mark_as'] ?? 'attendance';
        $markBy = $validated['mark_by'] ?? 'date_range';

        if ($markBy === 'month') {
            $m = (int) ($validated['month'] ?? Carbon::now($tz)->month);
            $y = (int) ($validated['year'] ?? Carbon::now($tz)->year);
            $start = Carbon::create($y, $m, 1, 0, 0, 0, $tz)->startOfDay();
            $end = $start->copy()->endOfMonth()->startOfDay();
        } else {
            $start = Carbon::parse($validated['start_date'], $tz)->startOfDay();
            $end = Carbon::parse($validated['end_date'], $tz)->startOfDay();
            if ($end->lt($start)) {
                return back()->withErrors(['end_date' => 'End date must be on or after start date.']);
            }
        }

        if ($start->diffInDays($end) > 31) {
            return back()->withErrors(['end_date' => 'Bulk mark range cannot exceed 31 days.']);
        }

        if ($markAs === 'attendance' && !empty($validated['clock_out_time']) && !empty($validated['clock_in_time'])) {
            $sampleIn = Carbon::parse($start->format('Y-m-d') . ' ' . $validated['clock_in_time'], $tz);
            $sampleOut = Carbon::parse($start->format('Y-m-d') . ' ' . $validated['clock_out_time'], $tz);
            if ($sampleOut->lessThanOrEqualTo($sampleIn)) {
                return back()->withErrors(['clock_out_time' => 'Clock out time must be after clock in time.']);
            }
        }

        $setting = AttendanceSetting::with('defaultShift')->first();
        $openDays = $this->policy->resolveOpenDays($setting);

        $holidays = Holiday::query()
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->pluck('date')
            ->map(fn ($d) => Carbon::parse($d)->format('Y-m-d'))
            ->flip();

        $employeesByUser = Employee::whereIn('user_id', $validated['user_ids'])->get()->keyBy('user_id');

        $approvedLeaves = Leave::query()
            ->whereIn('user_id', $validated['user_ids'])
            ->where('status', 'approved')
            ->whereBetween('leave_date', [$start->toDateString(), $end->toDateString()])
            ->get()
            ->groupBy('user_id');

        $overwrite = (bool) ($validated['overwrite_attendance'] ?? false);
        $halfDay = (bool) ($validated['half_day'] ?? false);
        $late = $halfDay ? false : (bool) ($validated['late'] ?? false);
        $created = 0;

        DB::transaction(function () use ($validated, $start, $end, $holidays, $employeesByUser, $approvedLeaves, $openDays, $overwrite, $markAs, $halfDay, $late, $setting, $request, $actor, $tz, &$created) {
            $period = CarbonPeriod::create($start, $end);

            foreach ($validated['user_ids'] as $userId) {
                $emp = $employeesByUser->get($userId);
                $joiningDateStr = $emp?->joining_date ? Carbon::parse($emp->joining_date)->format('Y-m-d') : null;
                $userLeaves = $approvedLeaves->get($userId)?->keyBy(fn ($l) => Carbon::parse($l->leave_date)->format('Y-m-d')) ?? collect();
                $groupToken = Str::random(16);

                foreach ($period as $date) {
                    $dateStr = $date->format('Y-m-d');
                    if (isset($holidays[$dateStr]) || ($joiningDateStr && $dateStr < $joiningDateStr) || $this->policy->isDayOff($date, null, $openDays)) {
                        continue;
                    }

                    $dayStartUtc = Carbon::parse($dateStr, $tz)->startOfDay()->setTimezone('UTC');
                    $dayEndUtc = Carbon::parse($dateStr, $tz)->endOfDay()->setTimezone('UTC');

                    if ($markAs === 'leave') {
                        $leaveType = isset($validated['leave_type_id']) ? LeaveType::find($validated['leave_type_id']) : LeaveType::first();
                        if (!$leaveType) {
                            continue;
                        }
                        if ($overwrite) {
                            Attendance::where('user_id', $userId)->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->delete();
                            Leave::where('user_id', $userId)->whereDate('leave_date', $dateStr)->delete();
                        } elseif ($userLeaves->has($dateStr)) {
                            continue;
                        }

                        $rawDur = $validated['leave_duration'] ?? 'single';
                        $isMulti = $start->toDateString() !== $end->toDateString() && $rawDur !== 'half day';

                        Leave::create([
                            'user_id' => $userId,
                            'leave_type_id' => $leaveType->id,
                            'paid' => (bool) $leaveType->paid,
                            'group_token' => $isMulti ? $groupToken : null,
                            'leave_date' => $dateStr,
                            'duration' => $rawDur === 'half day' ? 'half day' : ($isMulti ? 'multiple' : 'single'),
                            'half_day_type' => $rawDur === 'half day' ? 'first_half' : null,
                            'status' => 'approved',
                            'added_by' => $actor?->id,
                            'approved_by' => $actor?->id,
                            'approved_at' => now(),
                            'reason' => 'Marked manually via Bulk Attendance',
                        ]);
                        $created++;
                        continue;
                    }

                    if ($userLeaves->has($dateStr)) {
                        continue;
                    }

                    $exists = Attendance::where('user_id', $userId)->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->exists();
                    if ($exists && !$overwrite) {
                        continue;
                    }
                    if ($exists && $overwrite) {
                        Attendance::where('user_id', $userId)->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])->delete();
                    }

                    $clockInUtc = Carbon::parse("{$dateStr} {$validated['clock_in_time']}", $tz)->setTimezone('UTC');
                    $clockOutUtc = !empty($validated['clock_out_time'])
                        ? Carbon::parse("{$dateStr} {$validated['clock_out_time']}", $tz)->setTimezone('UTC')
                        : null;

                    $attendance = Attendance::create([
                        'user_id' => $userId,
                        'added_by' => $actor?->id,
                        'shift_id' => $validated['shift_id'] ?? $this->policy->resolveShiftId((int) $userId, $dateStr, $setting),
                        'clock_in_time' => $clockInUtc,
                        'clock_out_time' => $clockOutUtc,
                        'working_from' => $validated['working_from'] ?? 'office',
                        'work_from_type' => in_array($validated['working_from'] ?? 'office', ['office', 'home', 'other'], true) ? ($validated['working_from'] ?? 'office') : 'office',
                        'source' => 'bulk',
                        'late' => $late,
                        'half_day' => $halfDay,
                        'overwrite_attendance' => $overwrite,
                        'clock_in_ip' => $request->ip(),
                        'clock_out_ip' => $clockOutUtc ? $request->ip() : null,
                    ]);
                    $this->policy->logAudit($attendance, 'bulk_marked', $actor?->id, $request->ip(), 'Bulk attendance marked', null, $attendance->toArray(), null);
                    $created++;
                }
            }
        });

        $label = $markAs === 'leave' ? 'leave' : 'attendance';

        return back()->with('success', "Bulk {$label} marked for {$created} entries.");
    }

    public function selfClockIn(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $setting = AttendanceSetting::with('defaultShift')->first();
        if (!$actor || !$setting || !$setting->employee_clock_in_out) {
            abort(403, 'Employee self clock-in is disabled by administrator.');
        }

        // Enforce IP whitelist restriction if enabled in centralized Attendance Settings
        if ($setting->ip_check && !empty($setting->ip_address)) {
            $allowedIps = is_array($setting->ip_address)
                ? array_values(array_filter(array_map('trim', $setting->ip_address)))
                : [];
            if (!empty($allowedIps) && !in_array((string) $request->ip(), $allowedIps, true)) {
                return back()->withErrors(['clock_in' => 'Clock-in denied: your IP address (' . $request->ip() . ') is not in the authorized office network list.']);
            }
        }

        $validated = $request->validate([
            'working_from' => ['nullable', 'string', 'max:100'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        if (($setting->radius_check && (int) $setting->radius > 0) || $setting->save_current_location) {
            if (!isset($validated['latitude']) || !isset($validated['longitude'])) {
                return back()->withErrors(['clock_in' => 'Clock-in denied: GPS location is required by Attendance Settings.']);
            }
        }

        if ($setting->radius_check && (int) $setting->radius > 0) {
            $officeAddresses = CompanyAddress::whereNotNull('latitude')->whereNotNull('longitude')->get();
            if ($officeAddresses->isNotEmpty()) {
                $lat = (float) $validated['latitude'];
                $lng = (float) $validated['longitude'];
                $minDistance = $officeAddresses->min(fn (CompanyAddress $addr) => $this->haversineMeters($lat, $lng, (float) $addr->latitude, (float) $addr->longitude));

                if ($minDistance > (int) $setting->radius) {
                    $rounded = (int) round($minDistance);
                    return back()->withErrors(['clock_in' => "Clock-in denied: you are {$rounded}m away from the nearest office (allowed radius: {$setting->radius}m)."]);
                }
            }
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $dateStr = $nowLocal->format('Y-m-d');
        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $todayAtts = Attendance::where('user_id', $actor->id)
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->get();

        if ($todayAtts->contains(fn (Attendance $a) => $a->clock_out_time === null)) {
            return back()->withErrors(['clock_in' => 'You already have an active clock-in session today.']);
        }

        $shiftId = $this->policy->resolveShiftId($actor->id, $dateStr, $setting);
        $shift = $shiftId ? Shift::find($shiftId) : $setting->defaultShift;

        if ($shift && $shift->early_clock_in !== null && (int) $shift->early_clock_in > 0 && $shift->office_start_time) {
            $shiftStartLocal = Carbon::parse("{$dateStr} {$shift->office_start_time}", $tz);
            $earliestAllowed = $shiftStartLocal->copy()->subMinutes((int) $shift->early_clock_in);
            if ($nowLocal->lt($earliestAllowed)) {
                return back()->withErrors([
                    'clock_in' => "Clock-in denied: earliest allowed clock-in for {$shift->name} is {$earliestAllowed->format('h:i A')}.",
                ]);
            }
        }

        $maxClockIns = (int) ($shift?->clockin_in_day ?? $setting->clockin_in_day ?? 1);

        if ($maxClockIns > 0 && $todayAtts->count() >= $maxClockIns) {
            return back()->withErrors(['clock_in' => "Maximum daily clock-in limit ({$maxClockIns}) reached."]);
        }

        [$late, $halfDay] = $this->policy->resolveLateAndHalfDayFlags($nowLocal, $shift, $setting, true, false, false);
        $workingFrom = $validated['working_from'] ?? ($setting->auto_clock_in_location ?: 'office');

        $attendance = Attendance::create([
            'user_id' => $actor->id,
            'added_by' => $actor->id,
            'shift_id' => $shiftId,
            'clock_in_time' => $nowLocal->copy()->setTimezone('UTC'),
            'working_from' => $workingFrom,
            'work_from_type' => in_array($workingFrom, ['office', 'home', 'other'], true) ? $workingFrom : 'other',
            'source' => 'employee_self',
            'late' => $late,
            'half_day' => $halfDay,
            'clock_in_ip' => $request->ip(),
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ]);

        $this->policy->logAudit($attendance, 'created', $actor->id, $request->ip(), 'Employee self clock-in', null, $attendance->toArray(), null);

        return back()->with('success', 'Clocked in at ' . $nowLocal->format('h:i A') . '.');
    }

    public function selfClockOut(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $setting = AttendanceSetting::first();
        if (!$actor || !$setting || !$setting->employee_clock_in_out) {
            abort(403, 'Employee self clock-out is disabled by administrator.');
        }

        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $nowLocal = Carbon::now($tz);
        $dayStartUtc = $nowLocal->copy()->startOfDay()->setTimezone('UTC');
        $dayEndUtc = $nowLocal->copy()->endOfDay()->setTimezone('UTC');

        $openPunch = Attendance::where('user_id', $actor->id)
            ->whereBetween('clock_in_time', [$dayStartUtc, $dayEndUtc])
            ->whereNull('clock_out_time')
            ->latest('clock_in_time')
            ->first();

        if (!$openPunch) {
            return back()->withErrors(['clock_out' => 'No active clock-in found for today.']);
        }

        $oldValues = $openPunch->toArray();
        $openPunch->update([
            'clock_out_time' => $nowLocal->copy()->setTimezone('UTC'),
            'clock_out_ip' => $request->ip(),
        ]);
        $fresh = $openPunch->fresh()->toArray();

        $this->policy->logAudit(
            $openPunch,
            'updated',
            $actor->id,
            $request->ip(),
            'Employee self clock-out',
            $oldValues,
            $fresh,
            $this->policy->computeDiff($oldValues, $fresh)
        );

        return back()->with('success', 'Clocked out at ' . $nowLocal->format('h:i A') . '.');
    }

    public function qrClockIn(Request $request): RedirectResponse
    {
        $setting = AttendanceSetting::first();
        if (!$setting || !$setting->qr_code) {
            return redirect('/attendance')->withErrors([
                'qr_code' => 'QR Code Clock-In is disabled in Attendance Settings.',
            ]);
        }

        $response = $this->selfClockIn($request);
        $session = $response->getSession();
        if ($session && $session->has('errors') && $session->get('errors')->any()) {
            $bag = $session->get('errors')->getBag('default');
            return redirect('/attendance')->withErrors($bag);
        }

        return redirect('/attendance')->with('success', 'QR Code Clock-In recorded.');
    }

    private function haversineMeters(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) * sin($dLon / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return $earthRadius * $c;
    }
}
