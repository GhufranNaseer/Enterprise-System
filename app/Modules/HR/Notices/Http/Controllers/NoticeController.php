<?php

namespace App\Modules\HR\Notices\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\HR\Employees\Models\Department;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Notices\Models\Notice;
use App\Modules\HR\Notices\Models\NoticeView;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NoticeController extends Controller
{
    public function __construct(private readonly SystemNotificationService $notifications) {}
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $viewScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'view_notice');
        if ($viewScope === 'none') {
            abort(403, 'You do not have permission to view notices.');
        }

        $search = trim((string) $request->query('search', ''));
        $departmentId = is_numeric($request->query('department_id')) ? (int) $request->query('department_id') : null;
        $actorDeptId = $actor ? Employee::where('user_id', $actor->id)->value('department_id') : null;

        $query = Notice::with(['department:id,name', 'author:id,name,image', 'views.user:id,name,email,image'])
            ->withCount('views')
            ->orderByDesc('id');

        if ($viewScope === 'added' && $actor) {
            $query->where('added_by', $actor->id);
        } elseif (!$isSuper && $actor) {
            $query->where(function ($q) use ($actorDeptId, $actor) {
                $q->whereNull('department_id')->orWhere('added_by', $actor->id);
                if ($actorDeptId) {
                    $q->orWhere('department_id', $actorDeptId);
                }
            });
        }

        if ($departmentId) {
            $query->where('department_id', $departmentId);
        }
        if ($search !== '') {
            $query->where(fn ($q) => $q->where('heading', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%"));
        }

        $readIds = $actor
            ? NoticeView::where('user_id', $actor->id)->whereNotNull('read_at')->pluck('notice_id')->flip()->all()
            : [];

        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_notice');
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_notice');
        $dateFormat = CompanySetting::first()?->date_format ?: 'd M Y';

        $notices = $query->get()->map(fn (Notice $n) => [
            'id' => $n->id,
            'heading' => $n->heading,
            'description' => $n->description ?? '',
            'to' => $n->to,
            'department_id' => $n->department_id,
            'department_name' => $n->department?->name ?? 'All Departments',
            'author_name' => $n->author?->name ?? 'System',
            'author_image_url' => $n->author?->image_url,
            'created_at_label' => $n->created_at?->format("{$dateFormat}, h:i A") ?? '—',
            'views_count' => (int) $n->views_count,
            'read_by' => $n->views->filter(fn ($v) => $v->read_at !== null)->map(fn ($v) => [
                'user_id' => $v->user_id,
                'name' => $v->user?->name ?? 'Employee',
                'image_url' => $v->user?->image_url,
                'read_at_label' => $v->read_at?->format('d M Y, h:i A') ?? '—',
            ])->values()->all(),
            'is_read' => isset($readIds[$n->id]),
            'can_edit' => $isSuper || $editScope === 'all' || ($editScope === 'added' && (int) $n->added_by === (int) $actor?->id),
            'can_delete' => $isSuper || $deleteScope === 'all' || ($deleteScope === 'added' && (int) $n->added_by === (int) $actor?->id),
        ])->values()->all();

        return Inertia::render('HR/Notices/Index', [
            'notices' => $notices,
            'departments' => fn () => Department::orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'department_id' => $departmentId ? (string) $departmentId : 'all',
            ],
            'can' => [
                'add' => $isSuper || PermissionScope::permission($actor, 'add_notice') !== 'none',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'add_notice') === 'none') {
            abort(403, 'You do not have permission to create notices.');
        }

        $validated = $request->validate([
            'heading' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'to' => ['nullable', 'in:employee,all'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
        ]);

        $notice = Notice::create([
            'heading' => trim($validated['heading']),
            'description' => $validated['description'] ?? null,
            'to' => $validated['to'] ?? 'employee',
            'department_id' => $validated['department_id'] ?? null,
            'added_by' => $actor?->id,
        ]);

        $recipientQuery = User::where('status', 'active')->where('is_employee', true);
        if ($actor) {
            $recipientQuery->where('id', '!=', $actor->id);
        }
        if ($notice->department_id) {
            $recipientQuery->whereHas('employee', fn ($e) => $e->where('department_id', $notice->department_id));
        }

        $this->notifications->notifyUsers(
            $recipientQuery->get(),
            'new-notice',
            'New Notice: ' . $notice->heading,
            str($notice->description ?? 'A new company announcement has been published.')->limit(120)->toString(),
            '/notices'
        );

        return back()->with('success', 'Notice published.');
    }

    public function update(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $editScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'edit_notice');

        if ($editScope === 'none' || ($editScope === 'added' && (int) $notice->added_by !== (int) $actor?->id)) {
            abort(403, 'You do not have permission to edit this notice.');
        }

        $validated = $request->validate([
            'heading' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'to' => ['nullable', 'in:employee,all'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
        ]);

        $notice->update([
            'heading' => trim($validated['heading']),
            'description' => $validated['description'] ?? null,
            'to' => $validated['to'] ?? 'employee',
            'department_id' => $validated['department_id'] ?? null,
        ]);

        return back()->with('success', 'Notice updated.');
    }

    public function markRead(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $request->user();
        if (!$actor) {
            abort(403);
        }

        NoticeView::updateOrCreate(
            ['notice_id' => $notice->id, 'user_id' => $actor->id],
            ['read_at' => now()]
        );

        return back()->with('success', 'Notice marked as read.');
    }

    public function destroy(Request $request, Notice $notice): RedirectResponse
    {
        $actor = $request->user();
        $isSuper = PermissionScope::isSuperAdmin($actor);
        $deleteScope = $isSuper ? 'all' : PermissionScope::permission($actor, 'delete_notice');

        if ($deleteScope === 'none' || ($deleteScope === 'added' && (int) $notice->added_by !== (int) $actor?->id)) {
            abort(403, 'You do not have permission to delete this notice.');
        }

        $notice->delete();

        return back()->with('success', 'Notice deleted.');
    }
}
