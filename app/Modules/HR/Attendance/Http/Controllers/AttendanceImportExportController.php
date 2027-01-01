<?php

namespace App\Modules\HR\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Attendance\Models\Attendance;
use App\Modules\HR\Attendance\Models\AttendanceSetting;
use App\Modules\HR\Attendance\Services\AttendancePolicyService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceImportExportController extends Controller
{
    public function __construct(private readonly AttendancePolicyService $policy) {}

    public function export(Request $request): StreamedResponse
    {
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $now = Carbon::now($tz);
        $month = (int) $request->query('month', $now->month);
        $year = (int) $request->query('year', $now->year);
        $departmentId = $request->query('department_id') && is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $designationId = $request->query('designation_id') && is_numeric($request->query('designation_id')) ? (int) $request->query('designation_id') : null;
        $employeeId = $request->query('employee_id') && is_numeric($request->query('employee_id')) ? (int) $request->query('employee_id') : null;
        $flag = (string) $request->query('flag', 'all');
        $source = (string) $request->query('source', 'all');

        $startUtc = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->startOfDay()->setTimezone('UTC');
        $endUtc = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->endOfMonth()->endOfDay()->setTimezone('UTC');

        $query = Attendance::query()
            ->with(['user:id,name', 'user.employee:id,user_id,employee_code,department_id', 'user.employee.department:id,name', 'shift:id,name'])
            ->whereBetween('clock_in_time', [$startUtc, $endUtc])
            ->orderBy('clock_in_time');

        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $attScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_attendance');
        $managedUserIds = PermissionScope::managedUserIds($actor);
        $this->policy->applyAttendanceViewScope($query, $attScope, $actor, $managedUserIds);

        if ($departmentId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('department_id', $departmentId));
        }
        if ($designationId) {
            $query->whereHas('user.employee', fn ($e) => $e->where('designation_id', $designationId));
        }
        if ($employeeId) {
            $query->where('user_id', $employeeId);
        }
        if ($flag === 'late') {
            $query->where('late', true);
        } elseif ($flag === 'half_day') {
            $query->where('half_day', true);
        }
        if ($source !== 'all' && $source !== '') {
            $query->where('source', $source);
        }

        $rows = $query->get();
        $filename = "attendance-{$year}-" . str_pad((string) $month, 2, '0', STR_PAD_LEFT) . '.csv';

        return response()->streamDownload(function () use ($rows, $tz) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Employee Code', 'Employee', 'Department', 'Date (PKT)', 'Clock In (PKT)', 'Clock Out (PKT)', 'Shift', 'Working From', 'Late', 'Half Day', 'Source', 'Device / IP']);
            foreach ($rows as $row) {
                $inLocal = $row->clock_in_time?->copy()->setTimezone($tz);
                $outLocal = $row->clock_out_time?->copy()->setTimezone($tz);
                fputcsv($handle, [
                    $row->user?->employee?->employee_code ?? ('EMP-' . $row->user_id),
                    $row->user?->name ?? 'Unknown',
                    $row->user?->employee?->department?->name ?? '—',
                    $inLocal?->format('Y-m-d') ?? '',
                    $inLocal?->format('h:i A') ?? '',
                    $outLocal?->format('h:i A') ?? '',
                    $row->shift?->name ?? 'General Shift',
                    $row->working_from ?: ($row->work_from_type ?: 'office'),
                    $row->late ? 'Yes' : 'No',
                    $row->half_day ? 'Yes' : 'No',
                    $row->source ?? 'web',
                    $row->clock_in_ip ?? '',
                ]);
            }
            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function importTemplate(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['employee_email', 'date', 'clock_in', 'clock_out', 'working_from', 'late', 'half_day']);
            fputcsv($handle, ['employee@example.com', Carbon::now(AttendancePolicyService::COMPANY_TIMEZONE)->format('Y-m-d'), '09:00', '17:30', 'office', 'no', 'no']);
            fclose($handle);
        }, 'attendance-import-template.csv', ['Content-Type' => 'text/csv']);
    }

    public function importStore(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ]);

        $path = $request->file('file')->getRealPath();
        $handle = fopen($path, 'r');
        if (!$handle) {
            return back()->withErrors(['file' => 'Unable to read uploaded CSV file.']);
        }

        $header = fgetcsv($handle);
        if (!$header) {
            fclose($handle);
            return back()->withErrors(['file' => 'CSV file is empty.']);
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $imported = 0;
        $skipped = 0;
        $setting = AttendanceSetting::with('defaultShift')->first();
        $tz = AttendancePolicyService::COMPANY_TIMEZONE;
        $actor = $request->user();

        DB::transaction(function () use ($handle, $header, $setting, $tz, $request, $actor, &$imported, &$skipped) {
            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) !== count($header)) {
                    $skipped++;
                    continue;
                }
                $data = array_combine($header, $row);
                $email = trim((string) ($data['employee_email'] ?? ''));
                $dateStr = trim((string) ($data['date'] ?? ''));
                $clockInStr = trim((string) ($data['clock_in'] ?? ''));

                if ($email === '' || $dateStr === '' || $clockInStr === '') {
                    $skipped++;
                    continue;
                }

                $user = User::where('email', $email)->first();
                if (!$user) {
                    $skipped++;
                    continue;
                }

                try {
                    $clockInLocal = Carbon::parse($dateStr . ' ' . $clockInStr, $tz);
                    $clockOutStr = trim((string) ($data['clock_out'] ?? ''));
                    $clockOutLocal = $clockOutStr !== '' ? Carbon::parse($dateStr . ' ' . $clockOutStr, $tz) : null;
                    if ($clockOutLocal && $clockOutLocal->lessThanOrEqualTo($clockInLocal)) {
                        $skipped++;
                        continue;
                    }
                } catch (\Throwable) {
                    $skipped++;
                    continue;
                }

                $halfDay = in_array(strtolower(trim((string) ($data['half_day'] ?? 'no'))), ['yes', '1', 'true'], true);
                $late = $halfDay ? false : in_array(strtolower(trim((string) ($data['late'] ?? 'no'))), ['yes', '1', 'true'], true);
                $workingFrom = trim((string) ($data['working_from'] ?? 'office')) ?: 'office';

                $attendance = Attendance::create([
                    'user_id' => $user->id,
                    'added_by' => $actor?->id,
                    'shift_id' => $this->policy->resolveShiftId($user->id, $clockInLocal->format('Y-m-d'), $setting),
                    'clock_in_time' => $clockInLocal->copy()->setTimezone('UTC'),
                    'clock_out_time' => $clockOutLocal?->copy()->setTimezone('UTC'),
                    'working_from' => $workingFrom,
                    'work_from_type' => in_array($workingFrom, ['office', 'home', 'other'], true) ? $workingFrom : 'other',
                    'source' => 'import',
                    'late' => $late,
                    'half_day' => $halfDay,
                    'clock_in_ip' => $request->ip(),
                ]);

                $this->policy->logAudit($attendance, 'imported', $actor?->id, $request->ip(), 'CSV attendance import', null, $attendance->toArray(), null);
                $imported++;
            }
        });

        fclose($handle);

        return back()->with('success', "Imported {$imported} attendance records ({$skipped} skipped).");
    }
}
