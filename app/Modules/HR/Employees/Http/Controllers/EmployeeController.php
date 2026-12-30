<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Designation;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Models\EmployeeDocument;
use App\Modules\HR\Employees\Models\EmployeeEmergencyContact;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Services\LeaveBalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $departmentId = (string) $request->query('department_id', 'all');
        $status = (string) $request->query('status', 'all');
        $perPage = (int) $request->query('per_page', 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        $query = Employee::query()->with([
            'user:id,name,email,status,mobile,gender,salutation,image,locale,country_id,country_phonecode,login_allowed,email_notifications',
            'user.roles:id,name',
            'department:id,name',
            'designation:id,name',
            'reportingManager:id,name,image',
        ]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('employee_code', 'like', "%{$search}%")
                    ->orWhere('cnic_passport', 'like', "%{$search}%")
                    ->orWhere('extension_no', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"))
                    ->orWhereHas('designation', fn ($d) => $d->where('name', 'like', "%{$search}%"));
            });
        }

        if ($departmentId !== 'all' && is_numeric($departmentId)) {
            $query->where('department_id', (int) $departmentId);
        }

        if ($status !== 'all') {
            $query->whereHas('user', fn ($u) => $u->where('status', $status));
        }

        $countries = DB::table('countries')
            ->orderBy('nicename')
            ->get(['id', 'iso', 'nicename', 'phonecode']);

        $countryNames = $countries->pluck('nicename', 'id')->all();

        $employees = $query->orderByDesc('id')->paginate($perPage)->withQueryString()->through(function (Employee $e) use ($countryNames) {
            $user = $e->user;
            return [
                'id' => $e->id,
                'user_id' => $e->user_id,
                'employee_code' => $e->employee_code ?: ('EMP-' . $e->user_id),
                'name' => $user?->name ?? 'Unknown',
                'email' => $user?->email ?? '',
                'mobile' => $user?->mobile ?? '',
                'country_id' => $user?->country_id,
                'country' => $user?->country_id ? ($countryNames[$user->country_id] ?? '—') : '—',
                'country_phonecode' => $user?->country_phonecode,
                'gender' => $user?->gender ?? 'male',
                'locale' => $user?->locale ?? 'en',
                'image' => $user?->image,
                'image_url' => $user?->image_url,
                'role' => $user?->roles->first()?->name ?? 'employee',
                'status' => $user?->status ?? 'active',
                'login_allowed' => (bool) ($user?->login_allowed ?? true),
                'email_notifications' => (bool) ($user?->email_notifications ?? true),
                'department_id' => $e->department_id,
                'department' => $e->department?->name ?? '—',
                'designation_id' => $e->designation_id,
                'designation' => $e->designation?->name ?? '—',
                'reporting_manager_id' => $e->reporting_manager_id,
                'reporting_manager' => $e->reportingManager?->name ?? '—',
                'reporting_manager_image_url' => $e->reportingManager?->image_url,
                'joining_date' => $e->joining_date?->format('Y-m-d') ?? '',
                'date_of_birth' => $e->date_of_birth?->format('Y-m-d') ?? '',
                'address' => $e->address ?? '',
                'about_me' => $e->about_me ?? '',
                'hourly_rate' => $e->hourly_rate !== null ? (string) $e->hourly_rate : '',
                'slack_username' => $e->slack_username ?? '',
                'skills' => is_array($e->skills) ? implode(', ', $e->skills) : '',
                'employment_type' => $e->employment_type ?? '',
                'marital_status' => $e->marital_status ?? 'unmarried',
                'extension_no' => $e->extension_no ?? '',
                'cnic_passport' => $e->cnic_passport ?? '',
                'father_husband_name' => $e->father_husband_name ?? '',
            ];
        });

        $nextNumber = (int) Employee::count() + 1;

        return Inertia::render('HR/Employees/Index', [
            'employees' => $employees,
            'stats' => [
                'total' => Employee::count(),
                'active' => Employee::whereHas('user', fn ($u) => $u->where('status', 'active'))->count(),
                'inactive' => Employee::whereHas('user', fn ($u) => $u->where('status', 'inactive'))->count(),
                'departments' => Department::count(),
            ],
            'filters' => [
                'search' => $search,
                'department_id' => $departmentId,
                'status' => $status,
                'per_page' => $perPage,
            ],
            'nextEmployeeCode' => (string) $nextNumber,
            'departments' => Department::orderBy('name')->get(['id', 'name']),
            'designations' => Designation::orderBy('name')->get(['id', 'name']),
            'managers' => User::where('is_employee', true)
                ->orderBy('name')
                ->get(['id', 'name', 'image'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'image_url' => $u->image_url,
                    'initials' => $u->initials,
                ]),
            'countries' => $countries,
            'roles' => Role::where('name', '!=', 'client')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'employee_code' => 'required|string|max:60',
            'name' => 'required|string|max:150',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'designation_id' => 'required|exists:designations,id',
            'department_id' => 'required|exists:departments,id',
            'image' => 'nullable|image|max:2048',
            'country_id' => 'nullable|exists:countries,id',
            'country_phonecode' => 'nullable|regex:/^[0-9]+$/|max:6',
            'mobile' => 'nullable|regex:/^[0-9]+$/|min:7|max:15',
            'gender' => 'required|in:male,female,others',
            'joining_date' => 'required|date',
            'date_of_birth' => 'nullable|date|before:today|after:1920-01-01',
            'reporting_manager_id' => [
                'nullable',
                'exists:users,id',
                Rule::notIn([$employee->user_id]),
            ],
            'locale' => 'nullable|string|max:10',
            'role' => 'required|exists:roles,name',
            'address' => 'nullable|string|max:1000',
            'about_me' => 'nullable|string|max:2000',
            'login_allowed' => 'required|boolean',
            'email_notifications' => 'required|boolean',
            'hourly_rate' => 'nullable|numeric|min:0',
            'slack_username' => 'nullable|string|max:80',
            'skills' => 'nullable|string|max:500',
            'employment_type' => 'nullable|string|max:40',
            'marital_status' => 'nullable|string|max:30',
            'extension_no' => 'nullable|regex:/^[0-9]+$/|max:10',
            'cnic_passport' => 'nullable|string|max:80',
            'father_husband_name' => 'nullable|string|max:150',
        ], [
            'reporting_manager_id.not_in' => 'An employee cannot report to themselves.',
        ]);

        $imagePath = $request->hasFile('image')
            ? $request->file('image')->store('avatars', 'public')
            : null;

        $skillsArray = $this->parseSkills($validated['skills'] ?? null);

        DB::transaction(function () use ($validated, $imagePath, $skillsArray) {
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

            $user->syncRoles([$validated['role']]);

            Employee::create([
                'user_id' => $user->id,
                'employee_code' => $validated['employee_code'],
                'department_id' => $validated['department_id'],
                'designation_id' => $validated['designation_id'],
                'reporting_manager_id' => $validated['reporting_manager_id'] ?? null,
                'joining_date' => $validated['joining_date'],
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'address' => $validated['address'] ?? null,
                'about_me' => $validated['about_me'] ?? null,
                'hourly_rate' => $validated['hourly_rate'] ?? null,
                'slack_username' => $validated['slack_username'] ?? null,
                'skills' => $skillsArray,
                'employment_type' => $validated['employment_type'] ?: null,
                'marital_status' => $validated['marital_status'] ?: 'unmarried',
                'extension_no' => $validated['extension_no'] ?? null,
                'cnic_passport' => $validated['cnic_passport'] ?? null,
                'father_husband_name' => $validated['father_husband_name'] ?? null,
            ]);
        });

        return back()->with('success', 'Employee saved successfully.');
    }

    public function update(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'employee_code' => 'required|string|max:60',
            'name' => 'required|string|max:150',
            'email' => 'required|email|unique:users,email,' . $employee->user_id,
            'password' => 'nullable|string|min:8',
            'status' => 'required|in:active,inactive',
            'designation_id' => 'required|exists:designations,id',
            'department_id' => 'required|exists:departments,id',
            'image' => 'nullable|image|max:2048',
            'country_id' => 'nullable|exists:countries,id',
            'country_phonecode' => 'nullable|regex:/^[0-9]+$/|max:6',
            'mobile' => 'nullable|regex:/^[0-9]+$/|min:7|max:15',
            'gender' => 'required|in:male,female,others',
            'joining_date' => 'required|date',
            'date_of_birth' => 'nullable|date|before:today|after:1920-01-01',
            'reporting_manager_id' => [
                'nullable',
                'exists:users,id',
                Rule::notIn([$employee->user_id]),
            ],
            'locale' => 'nullable|string|max:10',
            'role' => 'required|exists:roles,name',
            'address' => 'nullable|string|max:1000',
            'about_me' => 'nullable|string|max:2000',
            'login_allowed' => 'required|boolean',
            'email_notifications' => 'required|boolean',
            'hourly_rate' => 'nullable|numeric|min:0',
            'slack_username' => 'nullable|string|max:80',
            'skills' => 'nullable|string|max:500',
            'employment_type' => 'nullable|string|max:40',
            'marital_status' => 'nullable|string|max:30',
            'extension_no' => 'nullable|regex:/^[0-9]+$/|max:10',
            'cnic_passport' => 'nullable|string|max:80',
            'father_husband_name' => 'nullable|string|max:150',
        ], [
            'reporting_manager_id.not_in' => 'An employee cannot report to themselves.',
        ]);

        $imagePath = $request->hasFile('image')
            ? $request->file('image')->store('avatars', 'public')
            : $employee->user->image;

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
            $employee->user->syncRoles([$validated['role']]);

            $employee->update([
                'employee_code' => $validated['employee_code'],
                'department_id' => $validated['department_id'],
                'designation_id' => $validated['designation_id'],
                'reporting_manager_id' => $validated['reporting_manager_id'] ?? null,
                'joining_date' => $validated['joining_date'],
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'address' => $validated['address'] ?? null,
                'about_me' => $validated['about_me'] ?? null,
                'hourly_rate' => $validated['hourly_rate'] ?? null,
                'slack_username' => $validated['slack_username'] ?? null,
                'skills' => $skillsArray,
                'employment_type' => $validated['employment_type'] ?: null,
                'marital_status' => $validated['marital_status'] ?: 'unmarried',
                'extension_no' => $validated['extension_no'] ?? null,
                'cnic_passport' => $validated['cnic_passport'] ?? null,
                'father_husband_name' => $validated['father_husband_name'] ?? null,
            ]);
        });

        return back()->with('success', 'Employee updated successfully.');
    }

    public function updateRole(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'role' => 'required|exists:roles,name',
        ]);

        $employee->user->syncRoles([$validated['role']]);

        return back()->with('success', "Role updated to {$validated['role']}.");
    }

    public function export(): StreamedResponse
    {
        $employees = Employee::query()
            ->with(['user.roles:id,name', 'department:id,name', 'designation:id,name', 'reportingManager:id,name'])
            ->orderBy('id')
            ->get();

        return response()->streamDownload(function () use ($employees) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Employee ID', 'Name', 'Email', 'Mobile', 'Department', 'Designation',
                'Role', 'Reporting To', 'Joining Date', 'Status', 'Employment Type',
                'Extension No', 'CNIC / Passport', 'Father / Husband Name',
            ]);
            foreach ($employees as $e) {
                fputcsv($out, [
                    $e->employee_code,
                    $e->user?->name,
                    $e->user?->email,
                    $e->user?->mobile,
                    $e->department?->name,
                    $e->designation?->name,
                    $e->user?->roles->first()?->name,
                    $e->reportingManager?->name,
                    $e->joining_date?->format('Y-m-d'),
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

    public function profileDetails(Employee $employee, LeaveBalanceService $balances): JsonResponse
    {
        $documents = EmployeeDocument::where('user_id', $employee->user_id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (EmployeeDocument $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'filename' => $d->filename,
                'url' => $d->hashname ? asset('storage/' . $d->hashname) : null,
                'created_at' => $d->created_at?->format('d M Y'),
            ]);

        $contacts = EmployeeEmergencyContact::where('user_id', $employee->user_id)
            ->orderByDesc('id')
            ->get(['id', 'name', 'relationship', 'mobile', 'email', 'address']);

        $quotas = array_map(function (array $row) {
            unset($row['_internal_allocated'], $row['_internal_used'], $row['_internal_remaining']);
            return $row;
        }, $balances->forUser($employee->user_id));

        $recentLeaves = Leave::with('leaveType:id,name,color')
            ->where('user_id', $employee->user_id)
            ->orderByDesc('leave_date')
            ->limit(10)
            ->get()
            ->map(fn (Leave $l) => [
                'id' => $l->id,
                'type' => $l->leaveType?->name ?? '—',
                'color' => $l->leaveType?->color ?? '#2563eb',
                'date' => $l->leave_date?->format('d M Y') ?? '—',
                'duration' => $l->duration,
                'status' => $l->status,
            ]);

        return response()->json([
            'documents' => $documents,
            'contacts' => $contacts,
            'quotas' => $quotas,
            'recent_leaves' => $recentLeaves,
        ]);
    }

    public function storeDocument(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'file' => 'required|file|max:10240',
        ]);

        $uploaded = $request->file('file');
        $storedPath = $uploaded->store('employee-documents/' . $employee->user_id, 'public');

        EmployeeDocument::create([
            'user_id' => $employee->user_id,
            'name' => $validated['name'],
            'filename' => $uploaded->getClientOriginalName(),
            'hashname' => $storedPath,
        ]);

        return back()->with('success', 'Document uploaded.');
    }

    public function destroyDocument(Employee $employee, EmployeeDocument $document): RedirectResponse
    {
        if ((int) $document->user_id === (int) $employee->user_id) {
            if ($document->hashname && Storage::disk('public')->exists($document->hashname)) {
                Storage::disk('public')->delete($document->hashname);
            }
            $document->delete();
        }

        return back()->with('success', 'Document removed.');
    }

    public function storeContact(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'relationship' => 'required|string|max:60',
            'mobile' => 'required|regex:/^[0-9]+$/|min:7|max:15',
            'email' => 'nullable|email|max:150',
            'address' => 'nullable|string|max:500',
        ]);

        EmployeeEmergencyContact::create([
            'user_id' => $employee->user_id,
            ...$validated,
        ]);

        return back()->with('success', 'Emergency contact added.');
    }

    public function destroyContact(Employee $employee, EmployeeEmergencyContact $contact): RedirectResponse
    {
        if ((int) $contact->user_id === (int) $employee->user_id) {
            $contact->delete();
        }

        return back()->with('success', 'Emergency contact removed.');
    }

    /**
     * @return array<int, string>|null
     */
    private function parseSkills(?string $raw): ?array
    {
        if (!$raw || trim($raw) === '') {
            return null;
        }
        $items = array_values(array_unique(array_filter(array_map('trim', explode(',', $raw)))));
        return count($items) > 0 ? $items : null;
    }
}
