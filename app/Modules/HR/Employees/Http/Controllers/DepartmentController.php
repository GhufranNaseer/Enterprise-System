<?php

namespace App\Modules\HR\Employees\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DepartmentController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        if (PermissionScope::permission($actor, 'view_department') === 'none') {
            abort(403, 'You do not have permission to view departments.');
        }

        $search = trim((string) $request->query('search', ''));

        $departments = Department::query()
            ->with('parent:id,name')
            ->withCount('employees')
            ->when($search !== '', fn ($q) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->get()
            ->map(fn (Department $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'parent_id' => $d->parent_id,
                'parent_name' => $d->parent?->name ?? '—',
                'employees_count' => $d->employees_count,
            ]);

        return Inertia::render('HR/Departments/Index', [
            'departments' => $departments,
            'filters' => ['search' => $search],
            'can' => [
                'add' => PermissionScope::permission($actor, 'add_department') === 'all',
                'edit' => PermissionScope::permission($actor, 'edit_department') === 'all',
                'delete' => PermissionScope::permission($actor, 'delete_department') === 'all',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'add_department') !== 'all') {
            abort(403, 'You do not have permission to add departments.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120|unique:departments,name',
            'parent_id' => 'nullable|exists:departments,id',
        ]);

        Department::create($validated);

        return back()->with('success', 'Department created.');
    }

    public function update(Request $request, Department $department): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'edit_department') !== 'all') {
            abort(403, 'You do not have permission to edit departments.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120|unique:departments,name,' . $department->id,
            'parent_id' => 'nullable|exists:departments,id|not_in:' . $department->id,
        ]);

        $department->update($validated);

        return back()->with('success', 'Department updated.');
    }

    public function destroy(Request $request, Department $department): RedirectResponse
    {
        if (PermissionScope::permission($request->user(), 'delete_department') !== 'all') {
            abort(403, 'You do not have permission to delete departments.');
        }

        if ($department->employees()->exists()) {
            return back()->withErrors(['delete' => 'Cannot delete a department with assigned employees.']);
        }

        $department->delete();

        return back()->with('success', 'Department deleted.');
    }
}
