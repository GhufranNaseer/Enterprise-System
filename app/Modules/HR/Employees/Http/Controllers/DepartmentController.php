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
        $isSuper = PermissionScope::isSuperAdmin($actor);
        if (!$isSuper && PermissionScope::permission($actor, 'view_department') === 'none') {
            abort(403, 'You do not have permission to view departments.');
        }

        $search = trim((string) $request->query('search', ''));

        $departments = Department::query()
            ->with('parent:id,name')
            ->withCount(['employees', 'children'])
            ->when($search !== '', fn ($q) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->get()
            ->map(fn (Department $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'parent_id' => $d->parent_id,
                'parent_name' => $d->parent?->name,
                'children_count' => (int) $d->children_count,
                'employees_count' => (int) $d->employees_count,
            ]);

        return Inertia::render('HR/Departments/Index', [
            'departments' => $departments,
            'allDepartments' => Department::orderBy('name')->get(['id', 'name', 'parent_id']),
            'filters' => ['search' => $search],
            'can' => [
                'add' => $isSuper || PermissionScope::permission($actor, 'add_department') === 'all',
                'edit' => $isSuper || PermissionScope::permission($actor, 'edit_department') === 'all',
                'delete' => $isSuper || PermissionScope::permission($actor, 'delete_department') === 'all',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_department') !== 'all') {
            abort(403, 'You do not have permission to add departments.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:departments,name'],
            'parent_id' => ['nullable', 'integer', 'exists:departments,id'],
        ]);

        Department::create([
            'name' => trim($validated['name']),
            'parent_id' => $validated['parent_id'] ?? null,
        ]);

        return back()->with('success', 'Department created.');
    }

    public function update(Request $request, Department $department): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'edit_department') !== 'all') {
            abort(403, 'You do not have permission to edit departments.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:departments,name,' . $department->id],
            'parent_id' => ['nullable', 'integer', 'exists:departments,id', 'not_in:' . $department->id],
        ]);

        if (!empty($validated['parent_id']) && $this->createsCycle($department->id, (int) $validated['parent_id'])) {
            return back()->withErrors(['parent_id' => 'Cannot assign a sub-department as its own ancestor.']);
        }

        $department->update([
            'name' => trim($validated['name']),
            'parent_id' => $validated['parent_id'] ?? null,
        ]);

        return back()->with('success', 'Department updated.');
    }

    public function destroy(Request $request, Department $department): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'delete_department') !== 'all') {
            abort(403, 'You do not have permission to delete departments.');
        }

        if ($department->employees()->exists()) {
            return back()->withErrors(['delete' => 'Cannot delete a department with assigned employees.']);
        }

        Department::where('parent_id', $department->id)->update(['parent_id' => $department->parent_id]);
        $department->delete();

        return back()->with('success', 'Department deleted.');
    }

    private function createsCycle(int $deptId, int $candidateParentId): bool
    {
        $visited = [$deptId => true];
        $curr = $candidateParentId;
        while ($curr) {
            if (isset($visited[$curr])) {
                return true;
            }
            $visited[$curr] = true;
            $curr = Department::where('id', $curr)->value('parent_id');
        }
        return false;
    }
}
