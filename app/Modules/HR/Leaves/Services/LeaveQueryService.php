<?php

namespace App\Modules\HR\Leaves\Services;

use App\Models\User;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\HR\Employees\Models\Employee;
use App\Modules\HR\Leaves\Models\Leave;
use App\Modules\HR\Leaves\Models\LeaveAttachment;
use App\Modules\HR\Leaves\Models\LeaveSetting;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class LeaveQueryService
{
    /**
     * @param  array<int, int>  $managedUserIds
     * @param  array<string, mixed>  $filters
     */
    public function buildBaseQuery(
        ?User $actor,
        string $viewScope,
        string $reportingPermission,
        array $managedUserIds,
        array $filters,
        bool $includeStatus,
    ): QueryBuilder {
        $isSuper = PermissionScope::isSuperAdmin($actor);

        $query = DB::table('leaves')
            ->join('leave_types', 'leave_types.id', '=', 'leaves.leave_type_id')
            ->join('users', 'users.id', '=', 'leaves.user_id')
            ->leftJoin('employees', 'employees.user_id', '=', 'users.id')
            ->leftJoin('designations', 'designations.id', '=', 'employees.designation_id')
            ->leftJoin('users as approver', 'approver.id', '=', 'leaves.approved_by');

        if (($filters['view'] ?? 'list') === 'personal' && $actor) {
            $query->where('leaves.user_id', $actor->id);
        } elseif (!$isSuper) {
            if ($viewScope === 'none') {
                $query->whereRaw('1 = 0');
            } elseif ($viewScope === 'owned' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.user_id', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            } elseif ($viewScope === 'added' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.added_by', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            } elseif ($viewScope === 'both' && $actor) {
                $query->where(function ($q) use ($actor, $reportingPermission, $managedUserIds) {
                    $q->where('leaves.user_id', $actor->id)->orWhere('leaves.added_by', $actor->id);
                    if ($reportingPermission !== 'cannot-approve' && !empty($managedUserIds)) {
                        $q->orWhereIn('leaves.user_id', $managedUserIds);
                    }
                });
            }
        }

        if (!empty($filters['reporting_team']) && $actor) {
            $query->where('employees.reporting_manager_id', $actor->id);
        }
        if (($filters['employee_id'] ?? 'all') !== 'all' && is_numeric($filters['employee_id'])) {
            $query->where('leaves.user_id', (int) $filters['employee_id']);
        }
        if (($filters['leave_type_id'] ?? 'all') !== 'all' && is_numeric($filters['leave_type_id'])) {
            $query->where('leaves.leave_type_id', (int) $filters['leave_type_id']);
        }
        if ($includeStatus && in_array($filters['status'] ?? 'all', ['pending', 'approved', 'rejected'], true)) {
            $query->where('leaves.status', $filters['status']);
        }
        if (!empty($filters['start_date'])) {
            $query->whereDate('leaves.leave_date', '>=', $filters['start_date']);
        }
        if (!empty($filters['end_date'])) {
            $query->whereDate('leaves.leave_date', '<=', $filters['end_date']);
        }
        if (!empty($filters['search'])) {
            $like = '%' . $filters['search'] . '%';
            $query->where(function ($q) use ($like) {
                $q->where('users.name', 'like', $like)
                    ->orWhere('employees.employee_code', 'like', $like)
                    ->orWhere('approver.name', 'like', $like)
                    ->orWhere('leaves.reason', 'like', $like)
                    ->orWhere('leave_types.name', 'like', $like);
            });
        }

        return $query;
    }

    public function assertCanManagerOrGlobalAct(?User $actor, Leave $leave, string $action): void
    {
        if (!$actor) {
            abort(403);
        }
        if (PermissionScope::isSuperAdmin($actor) || PermissionScope::permission($actor, 'approve_or_reject_leaves') === 'all') {
            return;
        }

        $reportingPermission = (string) (LeaveSetting::value('manager_permission') ?: 'approved');
        $isDirectReport = Employee::where('user_id', $leave->user_id)
            ->where('reporting_manager_id', $actor->id)
            ->exists();

        if (!$isDirectReport || (int) $leave->user_id === (int) $actor->id || $reportingPermission === 'cannot-approve') {
            abort(403, 'You do not have permission to perform this leave approval action.');
        }

        if ($action === 'approve' && $reportingPermission !== 'approved') {
            abort(403, 'Reporting managers can only pre-approve leaves under current settings.');
        }
    }

    public function saveAttachments(Request $request, Leave $leave, ?int $actorId): void
    {
        if (!$request->hasFile('uploads')) {
            return;
        }

        foreach ((array) $request->file('uploads') as $file) {
            if (!$file) {
                continue;
            }
            $storedPath = $file->store('leave-attachments/' . $leave->id, 'public');
            LeaveAttachment::create([
                'leave_id' => $leave->id,
                'user_id' => $actorId ?? $leave->user_id,
                'filename' => $file->getClientOriginalName(),
                'hashname' => $storedPath,
                'size' => (int) $file->getSize(),
            ]);
        }
    }

    public function purgeAttachments(Leave $leave): void
    {
        foreach ($leave->attachments as $att) {
            if ($att->hashname && Storage::disk('public')->exists($att->hashname)) {
                Storage::disk('public')->delete($att->hashname);
            }
            $att->delete();
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function formatAttachment(LeaveAttachment $att): array
    {
        $bytes = (int) $att->size;
        $sizeLabel = '—';
        if ($bytes > 0) {
            $units = ['B', 'KB', 'MB', 'GB'];
            $pow = min((int) floor(log($bytes, 1024)), count($units) - 1);
            $sizeLabel = round($bytes / (1024 ** $pow), 1) . ' ' . $units[$pow];
        }

        return [
            'id' => $att->id,
            'filename' => $att->filename,
            'size' => $sizeLabel,
            'url' => $att->hashname ? asset('storage/' . $att->hashname) : null,
            'download_url' => "/leaves/attachments/{$att->id}/download",
        ];
    }
}
