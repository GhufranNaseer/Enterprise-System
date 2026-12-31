<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Designation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DesignationController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        if (PermissionScope::permission($actor, 'view_designation') === 'none') {
            abort(403, 'You do not have permission to view designations.');
        }

        $search = trim((string) $request->query('search', ''));

        $designations = Designation::query()
            ->withCount('employees')
            ->when($search !== '', fn ($q) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->get()
            ->map(fn (Designation $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'parent_id' => $d->parent_id,
                'employees_count' => $d->employees_count,
            ]);

        return Inertia::render('HR/Designations/Index', [
            'designations' => $designations,
            'filters' => ['search' => $search],
            'can' => [
                'add' => PermissionScope::permission($actor, 'add_designation') === 'all',
                'edit' => PermissionScope::permission($actor, 'edit_designation') === 'all',
                'delete' => PermissionScope::permission($actor, 'delete_designation') === 'all',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'add_designation') !== 'all') {
            abort(403, 'You do not have permission to add designations.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120|unique:designations,name',
            'parent_id' => 'nullable|exists:designations,id',
        ]);

        Designation::create($validated);

        return back()->with('success', 'Designation created.');
    }

    public function update(Request $request, Designation $designation): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'edit_designation') !== 'all') {
            abort(403, 'You do not have permission to edit designations.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120|unique:designations,name,' . $designation->id,
            'parent_id' => 'nullable|exists:designations,id|not_in:' . $designation->id,
        ]);

        $designation->update($validated);

        return back()->with('success', 'Designation updated.');
    }

    public function destroy(Request $request, Designation $designation): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'delete_designation') !== 'all') {
            abort(403, 'You do not have permission to delete designations.');
        }

        if ($designation->employees()->exists()) {
            return back()->withErrors(['delete' => 'Cannot delete a designation with assigned employees.']);
        }

        $designation->delete();

        return back()->with('success', 'Designation deleted.');
    }
}
