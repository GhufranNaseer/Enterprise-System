<?php

namespace App\Modules\HR\Employees\Services;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\EmployeeLeaveQuota;
use App\Modules\HR\Leaves\Models\LeaveType;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeDirectoryService
{
    /**
     * @param  array<string, mixed>  $validated
     */
    public function createEmployee(array $validated, ?UploadedFile $image, ?int $actorId): Employee
    {
        $imagePath = $image ? $image->store('avatars', 'public') : null;
        $skillsArray = $this->parseSkills($validated['skills'] ?? null);

        return DB::transaction(function () use ($validated, $imagePath, $skillsArray, $actorId) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'status' => 'active',
                'is_employee' => true,
                'mobile' => $validated['mobile'] ?? null,
                'gender' => $validated['gender'],
                'locale' => $validated['locale'] ?? 'en',
                'image' => $imagePath,
                'country_id' => $validated['country_id'] ?? null,
                'country_phonecode' => $validated['country_phonecode'] ?? null,
                'login_allowed' => (bool) $validated['login_allowed'],
                'email_notifications' => (bool) $validated['email_notifications'],
            ]);

            $this->assignWorksuiteRole($user, $validated['role']);
            PermissionScope::resetUserToRoleDefaults($user);

            $employee = Employee::create([
                'user_id' => $user->id,
                'added_by' => $actorId,
                'employee_code' => $validated['employee_code'],
                'department_id' => $validated['department_id'],
                'designation_id' => $validated['designation_id'],
                'reporting_manager_id' => $validated['reporting_manager_id'] ?? null,
                'joining_date' => $validated['joining_date'],
                'last_date' => $validated['last_date'] ?? null,
                'probation_end_date' => $validated['probation_end_date'] ?? null,
                'notice_period_start_date' => $validated['notice_period_start_date'] ?? null,
                'notice_period_end_date' => $validated['notice_period_end_date'] ?? null,
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'address' => $validated['address'] ?? null,
                'about_me' => $validated['about_me'] ?? null,
                'hourly_rate' => $validated['hourly_rate'] ?? null,
                'slack_username' => $validated['slack_username'] ?? null,
                'skills' => $skillsArray,
                'employment_type' => ($validated['employment_type'] ?? null) ?: null,
                'marital_status' => ($validated['marital_status'] ?? null) ?: 'unmarried',
                'extension_no' => $validated['extension_no'] ?? null,
                'cnic_passport' => $validated['cnic_passport'] ?? null,
                'father_husband_name' => $validated['father_husband_name'] ?? null,
            ]);

            foreach (LeaveType::all() as $lt) {
                EmployeeLeaveQuota::firstOrCreate(
                    ['user_id' => $user->id, 'leave_type_id' => $lt->id],
                    ['allocated_days' => (float) $lt->annual_quota]
                );
            }

            return $employee;
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function updateEmployee(Employee $employee, array $validated, ?UploadedFile $image): void
    {
        $imagePath = $image ? $image->store('avatars', 'public') : $employee->user->image;
        $skillsArray = $this->parseSkills($validated['skills'] ?? null);

        DB::transaction(function () use ($employee, $validated, $imagePath, $skillsArray) {
            $userPayload = [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'status' => $validated['status'],
                'mobile' => $validated['mobile'] ?? null,
                'gender' => $validated['gender'],
                'locale' => $validated['locale'] ?? 'en',
                'image' => $imagePath,
                'country_id' => $validated['country_id'] ?? null,
                'country_phonecode' => $validated['country_phonecode'] ?? null,
                'login_allowed' => (bool) $validated['login_allowed'],
                'email_notifications' => (bool) $validated['email_notifications'],
            ];

            if (!empty($validated['password'])) {
                $userPayload['password'] = Hash::make($validated['password']);
            }

            $employee->user->update($userPayload);
            $this->assignWorksuiteRole($employee->user, $validated['role']);

            $employee->update([
                'employee_code' => $validated['employee_code'],
                'department_id' => $validated['department_id'],
                'designation_id' => $validated['designation_id'],
                'reporting_manager_id' => $validated['reporting_manager_id'] ?? null,
                'joining_date' => $validated['joining_date'],
                'last_date' => $validated['last_date'] ?? null,
                'probation_end_date' => $validated['probation_end_date'] ?? null,
                'notice_period_start_date' => $validated['notice_period_start_date'] ?? null,
                'notice_period_end_date' => $validated['notice_period_end_date'] ?? null,
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'address' => $validated['address'] ?? null,
                'about_me' => $validated['about_me'] ?? null,
                'hourly_rate' => $validated['hourly_rate'] ?? null,
                'slack_username' => $validated['slack_username'] ?? null,
                'skills' => $skillsArray,
                'employment_type' => ($validated['employment_type'] ?? null) ?: null,
                'marital_status' => ($validated['marital_status'] ?? null) ?: 'unmarried',
                'extension_no' => $validated['extension_no'] ?? null,
                'cnic_passport' => $validated['cnic_passport'] ?? null,
                'father_husband_name' => $validated['father_husband_name'] ?? null,
            ]);
        });
    }

    public function assignWorksuiteRole(User $user, string $roleName): void
    {
        if ($user->isMainAdmin() && strtolower($roleName) !== 'admin') {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'role' => 'Main Admin role cannot be changed or removed.',
            ]);
        }

        $rolesToAssign = strtolower($roleName) === 'employee'
            ? ['employee']
            : array_values(array_unique(['employee', $roleName]));

        if (!Role::where('name', 'employee')->exists()) {
            $rolesToAssign = [$roleName];
        }

        $user->syncRoles($rolesToAssign);
        $user->unsetRelation('roles');

        if (!$user->customised_permissions) {
            PermissionScope::resetUserToRoleDefaults($user);
        } else {
            PermissionScope::flushCache($user->id);
        }
    }

    public function streamCsvExport(?string $status = null, ?string $departmentId = null, ?string $search = null): StreamedResponse
    {
        $query = Employee::query()
            ->with(['user.roles:id,name,display_name', 'department:id,name', 'designation:id,name', 'reportingManager:id,name'])
            ->orderBy('id');

        if ($status && $status !== 'all') {
            $query->whereHas('user', fn ($u) => $u->where('status', $status));
        }
        if ($departmentId && $departmentId !== 'all' && is_numeric($departmentId)) {
            $query->where('department_id', (int) $departmentId);
        }
        if ($search && trim($search) !== '') {
            $s = trim($search);
            $query->where(function ($q) use ($s) {
                $q->where('employee_code', 'like', "%{$s}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%"));
            });
        }

        $employees = $query->get();

        return response()->streamDownload(function () use ($employees) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Employee ID', 'Name', 'Email', 'Mobile', 'Department', 'Designation',
                'Role', 'Reporting To', 'Joining Date', 'Probation End', 'Notice Start', 'Notice End', 'Exit Date',
                'Status', 'Employment Type', 'Extension No', 'CNIC / Passport', 'Father / Husband Name',
            ]);
            foreach ($employees as $e) {
                $role = $e->user ? PermissionScope::effectiveRole($e->user) : null;
                fputcsv($out, [
                    $e->employee_code,
                    $e->user?->name,
                    $e->user?->email,
                    $e->user?->mobile,
                    $e->department?->name,
                    $e->designation?->name,
                    $role?->display_name ?? $role?->name,
                    $e->reportingManager?->name,
                    $e->joining_date?->format('Y-m-d'),
                    $e->probation_end_date?->format('Y-m-d'),
                    $e->notice_period_start_date?->format('Y-m-d'),
                    $e->notice_period_end_date?->format('Y-m-d'),
                    $e->last_date?->format('Y-m-d'),
                    $e->user?->status,
                    $e->employment_type,
                    $e->extension_no,
                    $e->cnic_passport,
                    $e->father_husband_name,
                ]);
            }
            fclose($out);
        }, 'employees-export-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    public function streamImportTemplate(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'employee_code', 'name', 'email', 'mobile', 'gender',
                'department', 'designation', 'joining_date', 'employment_type', 'marital_status',
            ]);
            fputcsv($out, [
                'EMP-900', 'Sample Employee', 'sample.employee@badarexpo.com', '03001234567', 'male',
                'Information Technology', 'Software Engineer', now()->format('Y-m-d'), 'full_time', 'unmarried',
            ]);
            fclose($out);
        }, 'employees-import-template.csv', ['Content-Type' => 'text/csv']);
    }

    /**
     * @return array{imported: int, skipped: int}
     */
    public function importCsv(string $filePath, ?int $actorId): array
    {
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            return ['imported' => 0, 'skipped' => 0];
        }

        $header = fgetcsv($handle);
        if (!$header) {
            fclose($handle);
            return ['imported' => 0, 'skipped' => 0];
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $imported = 0;
        $skipped = 0;

        DB::transaction(function () use ($handle, $header, $actorId, &$imported, &$skipped) {
            $leaveTypes = LeaveType::all();
            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) !== count($header)) {
                    $skipped++;
                    continue;
                }
                $data = array_combine($header, $row);
                $name = trim((string) ($data['name'] ?? ''));
                $email = strtolower(trim((string) ($data['email'] ?? '')));
                if ($name === '' || $email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    $skipped++;
                    continue;
                }
                if (User::where('email', $email)->exists()) {
                    $skipped++;
                    continue;
                }

                $deptName = trim((string) ($data['department'] ?? ''));
                $desigName = trim((string) ($data['designation'] ?? ''));
                $dept = $deptName !== '' ? Department::firstOrCreate(['name' => $deptName]) : Department::first();
                $desig = $desigName !== '' ? Designation::firstOrCreate(['name' => $desigName]) : Designation::first();

                $gender = strtolower(trim((string) ($data['gender'] ?? 'male')));
                if (!in_array($gender, ['male', 'female', 'others'], true)) {
                    $gender = 'male';
                }

                $user = User::create([
                    'name' => $name,
                    'email' => $email,
                    'password' => Hash::make('Password@123'),
                    'status' => 'active',
                    'is_employee' => true,
                    'mobile' => trim((string) ($data['mobile'] ?? '')) ?: null,
                    'gender' => $gender,
                    'login_allowed' => true,
                    'email_notifications' => true,
                ]);

                if (Role::where('name', 'employee')->exists()) {
                    $user->assignRole('employee');
                    PermissionScope::resetUserToRoleDefaults($user);
                }

                Employee::create([
                    'user_id' => $user->id,
                    'added_by' => $actorId,
                    'employee_code' => trim((string) ($data['employee_code'] ?? '')) ?: ('EMP-' . $user->id),
                    'department_id' => $dept?->id,
                    'designation_id' => $desig?->id,
                    'joining_date' => trim((string) ($data['joining_date'] ?? '')) ?: now()->format('Y-m-d'),
                    'employment_type' => trim((string) ($data['employment_type'] ?? '')) ?: 'full_time',
                    'marital_status' => trim((string) ($data['marital_status'] ?? '')) ?: 'unmarried',
                ]);

                foreach ($leaveTypes as $lt) {
                    EmployeeLeaveQuota::firstOrCreate(
                        ['user_id' => $user->id, 'leave_type_id' => $lt->id],
                        ['allocated_days' => (float) $lt->annual_quota]
                    );
                }

                $imported++;
            }
        });

        fclose($handle);
        return ['imported' => $imported, 'skipped' => $skipped];
    }

    /**
     * @return array<int, string>|null
     */
    public function parseSkills(?string $raw): ?array
    {
        if (!$raw || trim($raw) === '') {
            return null;
        }
        $items = array_values(array_unique(array_filter(array_map('trim', explode(',', $raw)))));
        return count($items) > 0 ? $items : null;
    }
}
