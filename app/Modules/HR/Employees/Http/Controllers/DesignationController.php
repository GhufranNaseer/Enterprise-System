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
        $isSuper = PermissionScope::isSuperAdmin($actor);
        if (!$isSuper && PermissionScope::permission($actor, 'view_designation') === 'none') {
            abort(403, 'You do not have permission to view designations.');
        }

        $search = trim((string) $request->query('search', ''));

        $designations = Designation::query()
            ->with('parent:id,name')
            ->withCount(['employees', 'children'])
            ->when($search !== '', fn ($q) => $q->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->get()
            ->map(fn (Designation $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'parent_id' => $d->parent_id,
                'parent_name' => $d->parent?->name,
                'children_count' => (int) $d->children_count,
                'employees_count' => (int) $d->employees_count,
            ]);

        return Inertia::render('HR/Designations/Index', [
            'designations' => $designations,
            'allDesignations' => Designation::orderBy('name')->get(['id', 'name', 'parent_id']),
            'filters' => ['search' => $search],
            'can' => [
                'add' => $isSuper || PermissionScope::permission($actor, 'add_designation') === 'all',
                'edit' => $isSuper || PermissionScope::permission($actor, 'edit_designation') === 'all',
                'delete' => $isSuper || PermissionScope::permission($actor, 'delete_designation') === 'all',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_designation') !== 'all') {
            abort(403, 'You do not have permission to add designations.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:designations,name'],
            'parent_id' => ['nullable', 'integer', 'exists:designations,id'],
        ]);

        Designation::create([
            'name' => trim($validated['name']),
            'parent_id' => $validated['parent_id'] ?? null,
        ]);

        return back()->with('success', 'Designation created.');
    }

    public function update(Request $request, Designation $designation): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'edit_designation') !== 'all') {
            abort(403, 'You do not have permission to edit designations.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:designations,name,' . $designation->id],
            'parent_id' => ['nullable', 'integer', 'exists:designations,id', 'not_in:' . $designation->id],
        ]);

        if (!empty($validated['parent_id']) && $this->createsCycle($designation->id, (int) $validated['parent_id'])) {
            return back()->withErrors(['parent_id' => 'Cannot assign a child designation as its own ancestor.']);
        }

        $designation->update([
            'name' => trim($validated['name']),
            'parent_id' => $validated['parent_id'] ?? null,
        ]);

        return back()->with('success', 'Designation updated.');
    }

    public function destroy(Request $request, Designation $designation): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'delete_designation') !== 'all') {
            abort(403, 'You do not have permission to delete designations.');
        }

        if ($designation->employees()->exists()) {
            return back()->withErrors(['delete' => 'Cannot delete a designation with assigned employees.']);
        }

        Designation::where('parent_id', $designation->id)->update(['parent_id' => $designation->parent_id]);
        $designation->delete();

        return back()->with('success', 'Designation deleted.');
    }

    private function createsCycle(int $desigId, int $candidateParentId): bool
    {
        $visited = [$desigId => true];
        $curr = $candidateParentId;
        while ($curr) {
            if (isset($visited[$curr])) {
                return true;
            }
            $visited[$curr] = true;
            $curr = Designation::where('id', $curr)->value('parent_id');
        }
        return false;
    }
}
