<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Models\EmployeeEmergencyContact;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class EmployeeContactController extends Controller
{
    public function store(Request $request, Employee $employee): RedirectResponse
    {
        $this->authorizeContact($request, $employee);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'relationship' => ['required', 'string', 'max:60'],
            'mobile' => ['required', 'regex:/^[0-9]+$/', 'min:7', 'max:15'],
            'email' => ['nullable', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:500'],
        ]);

        EmployeeEmergencyContact::create([
            'user_id' => $employee->user_id,
            ...$validated,
        ]);

        return back()->with('success', 'Emergency contact added.');
    }

    public function update(Request $request, Employee $employee, EmployeeEmergencyContact $contact): RedirectResponse
    {
        $this->authorizeContact($request, $employee);
        abort_unless((int) $contact->user_id === (int) $employee->user_id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'relationship' => ['required', 'string', 'max:60'],
            'mobile' => ['required', 'regex:/^[0-9]+$/', 'min:7', 'max:15'],
            'email' => ['nullable', 'email', 'max:150'],
            'address' => ['nullable', 'string', 'max:500'],
        ]);

        $contact->update($validated);

        return back()->with('success', 'Emergency contact updated.');
    }

    public function destroy(Request $request, Employee $employee, EmployeeEmergencyContact $contact): RedirectResponse
    {
        $this->authorizeContact($request, $employee);
        if ((int) $contact->user_id === (int) $employee->user_id) {
            $contact->delete();
        }

        return back()->with('success', 'Emergency contact removed.');
    }

    private function authorizeContact(Request $request, Employee $employee): void
    {
        $actor = $request->user();
        $isSelf = $actor && (int) $employee->user_id === (int) $actor->id;
        $canManage = PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_emergency_contact') === 'all'
            || $isSelf;

        if (!$canManage) {
            abort(403, 'You do not have permission to manage emergency contacts.');
        }
    }
}
