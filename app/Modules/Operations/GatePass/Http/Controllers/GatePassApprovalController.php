<?php

namespace App\Modules\Operations\GatePass\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Notifications\Services\SystemNotificationService;
use App\Modules\Operations\GatePass\Models\GatePassApprovalLog;
use App\Modules\Operations\GatePass\Models\GatePassItem;
use App\Modules\Operations\GatePass\Models\GatePassItemReturn;
use App\Modules\Operations\GatePass\Models\GatePassRequest;
use App\Modules\Operations\GatePass\Models\GatePassReturn;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GatePassApprovalController extends Controller
{
    public function approve(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        $gp->update([
            'status' => 'pending_store',
            'hod_id' => $request->user()->id,
            'hod_remarks' => $request->input('remarks'),
        ]);
        $this->log($gp, $request, 'hod_approved');
        $this->notifyRequester($gp, 'Gate Pass HOD Approved', "Gate Pass {$gp->request_number} approved by HOD.");
        return back()->with('success', 'HOD approval recorded.');
    }

    public function authorizePass(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        $gp->update([
            'status' => 'pending_security',
            'store_id' => $request->user()->id,
            'store_remarks' => $request->input('remarks'),
        ]);
        $this->log($gp, $request, 'store_authorized');
        $this->notifyRequester($gp, 'Gate Pass Store Authorized', "Gate Pass {$gp->request_number} authorized by Store.");
        return back()->with('success', 'Store authorization recorded.');
    }

    public function verify(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        $nextStatus = $gp->return_type === 'returnable' ? 'open' : 'completed';
        $gp->update([
            'status' => $nextStatus,
            'security_id' => $request->user()->id,
            'security_remarks' => $request->input('remarks'),
        ]);
        $this->log($gp, $request, 'security_verified');
        $this->notifyRequester($gp, 'Gate Pass Verified', "Gate Pass {$gp->request_number} verified at Security.");
        return back()->with('success', 'Security verification recorded.');
    }

    public function reject(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        $gp->update(['status' => 'rejected', 'remarks' => $request->input('remarks')]);
        $this->log($gp, $request, 'rejected');
        $this->notifyRequester($gp, 'Gate Pass Rejected', "Gate Pass {$gp->request_number} was rejected.");
        return back()->with('success', 'Gate Pass rejected.');
    }

    public function recordReturn(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::with('items')->findOrFail($id);
        $data = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.id' => 'required|exists:gate_pass_items,id',
            'items.*.quantity' => 'required|numeric|min:0',
            'remarks' => 'nullable|string',
        ]);

        DB::transaction(function () use ($gp, $data, $request) {
            $ret = GatePassReturn::create([
                'return_number' => 'GPR-' . now()->format('Y') . '-' . strtoupper(Str::random(4)),
                'parent_gatepass_id' => $gp->id,
                'parent_gatepass_number' => $gp->request_number,
                'returned_at' => now(),
                'received_by' => $request->user()->id,
                'remarks' => $data['remarks'] ?? null,
            ]);

            foreach ($data['items'] as $row) {
                $qty = (float) $row['quantity'];
                if ($qty <= 0) {
                    continue;
                }
                $item = GatePassItem::findOrFail($row['id']);
                $item->increment('returned_quantity', $qty);
                GatePassItemReturn::create([
                    'return_id' => $ret->id,
                    'gate_pass_request_id' => $gp->id,
                    'gate_pass_item_id' => $item->id,
                    'user_id' => $request->user()->id,
                    'quantity' => $qty,
                    'type' => 'return',
                    'status' => 'completed',
                ]);
            }

            $gp->refresh();
            $allReturned = $gp->items->every(fn ($i) => (float) $i->returned_quantity >= (float) $i->quantity);
            if ($allReturned) {
                $gp->update(['status' => 'completed']);
            }
            $this->log($gp, $request, 'return_recorded', $data['remarks'] ?? null);
        });

        return back()->with('success', 'Gate Pass return recorded.');
    }

    public function resubmit(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        if (!in_array($gp->status, ['rejected_hod', 'rejected_store', 'rejected_security'], true)) {
            return back()->withErrors(['status' => 'Only rejected gate passes can be resubmitted.']);
        }

        $gp->update(['status' => 'pending_hod']);
        $this->log($gp, $request, 'resubmitted', $request->input('remarks'));

        return back()->with('success', 'Gate Pass resubmitted for HOD approval.');
    }

    public function cancel(Request $request, int $id): RedirectResponse
    {
        $gp = GatePassRequest::findOrFail($id);
        if ($gp->status !== 'pending_hod') {
            return back()->withErrors(['status' => 'Only pending HOD gate passes can be cancelled.']);
        }

        $gp->update(['status' => 'cancelled']);
        $this->log($gp, $request, 'cancelled', $request->input('remarks'));
        $this->notifyRequester($gp, 'Gate Pass Cancelled', "Gate Pass {$gp->request_number} has been cancelled.");

        return back()->with('success', 'Gate Pass cancelled.');
    }

    private function log(GatePassRequest $gp, Request $request, string $action, ?string $remarks = null): void
    {
        GatePassApprovalLog::create([
            'gate_pass_request_id' => $gp->id,
            'user_id' => $request->user()->id,
            'action' => $action,
            'remarks' => $remarks ?? $request->input('remarks'),
            'ip_address' => $request->ip(),
        ]);
    }

    private function notifyRequester(GatePassRequest $gp, string $title, string $body): void
    {
        if ($gp->user_id && class_exists(SystemNotificationService::class)) {
            app(SystemNotificationService::class)->notifyUsers([$gp->user_id], $title, $body, "/gate-pass/{$gp->id}");
        }
    }
}
