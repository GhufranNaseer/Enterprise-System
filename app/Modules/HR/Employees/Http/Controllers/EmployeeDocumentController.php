<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Employees\Models\EmployeeDocument;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeDocumentController extends Controller
{
    public function store(Request $request, Employee $employee): RedirectResponse
    {
        $actor = $request->user();
        $scope = PermissionScope::isSuperAdmin($actor) ? 'all' : PermissionScope::permission($actor, 'add_documents');
        if (!PermissionScope::matchesRecord($scope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403, 'You do not have permission to upload documents for this employee.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'file' => ['required', 'file', 'max:10240'],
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

    public function update(Request $request, Employee $employee, EmployeeDocument $document): RedirectResponse
    {
        abort_unless((int) $document->user_id === (int) $employee->user_id, 404);

        $actor = $request->user();
        $scope = PermissionScope::isSuperAdmin($actor) ? 'all' : PermissionScope::permission($actor, 'edit_documents');
        if (!PermissionScope::matchesRecord($scope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403, 'You do not have permission to edit employee documents.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'file' => ['nullable', 'file', 'max:10240'],
        ]);

        $payload = ['name' => $validated['name']];
        if ($request->hasFile('file')) {
            if ($document->hashname && Storage::disk('public')->exists($document->hashname)) {
                Storage::disk('public')->delete($document->hashname);
            }
            $uploaded = $request->file('file');
            $payload['filename'] = $uploaded->getClientOriginalName();
            $payload['hashname'] = $uploaded->store('employee-documents/' . $employee->user_id, 'public');
        }

        $document->update($payload);

        return back()->with('success', 'Document updated.');
    }

    public function download(Request $request, Employee $employee, EmployeeDocument $document): StreamedResponse
    {
        abort_unless((int) $document->user_id === (int) $employee->user_id, 404);

        $actor = $request->user();
        $scope = PermissionScope::isSuperAdmin($actor) ? 'all' : PermissionScope::permission($actor, 'view_documents');
        if (!PermissionScope::matchesRecord($scope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403);
        }

        if (!$document->hashname || !Storage::disk('public')->exists($document->hashname)) {
            abort(404, 'Document file not found.');
        }

        return Storage::disk('public')->download($document->hashname, $document->filename);
    }

    public function destroy(Request $request, Employee $employee, EmployeeDocument $document): RedirectResponse
    {
        abort_unless((int) $document->user_id === (int) $employee->user_id, 404);

        $actor = $request->user();
        $scope = PermissionScope::isSuperAdmin($actor) ? 'all' : PermissionScope::permission($actor, 'delete_documents');
        if (!PermissionScope::matchesRecord($scope, $actor?->id, $employee->user_id, $employee->added_by)) {
            abort(403, 'You do not have permission to delete employee documents.');
        }

        if ($document->hashname && Storage::disk('public')->exists($document->hashname)) {
            Storage::disk('public')->delete($document->hashname);
        }
        $document->delete();

        return back()->with('success', 'Document removed.');
    }
}
