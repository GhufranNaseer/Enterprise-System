<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Services\EmployeeDirectoryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeImportExportController extends Controller
{
    public function __construct(private readonly EmployeeDirectoryService $directory) {}

    public function export(Request $request): StreamedResponse
    {
        return $this->directory->streamCsvExport(
            $request->query('status'),
            $request->query('department_id'),
            $request->query('search')
        );
    }

    public function template(): StreamedResponse
    {
        return $this->directory->streamImportTemplate();
    }

    public function import(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_employees') === 'none') {
            abort(403, 'You do not have permission to import employees.');
        }

        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ]);

        $res = $this->directory->importCsv($request->file('file')->getRealPath(), $actor?->id);

        return back()->with('success', "Imported {$res['imported']} employees ({$res['skipped']} skipped).");
    }
}
