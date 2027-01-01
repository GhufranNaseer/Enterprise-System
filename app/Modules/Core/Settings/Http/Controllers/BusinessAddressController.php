<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanyAddress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class BusinessAddressController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $this->authorizeManage($request);
        $validated = $this->validateAddress($request);

        if (!empty($validated['is_default']) || !CompanyAddress::exists()) {
            CompanyAddress::where('is_default', true)->update(['is_default' => false]);
            $validated['is_default'] = true;
        }

        CompanyAddress::create($validated);

        return back()->with('success', 'Business address added.');
    }

    public function update(Request $request, CompanyAddress $address): RedirectResponse
    {
        $this->authorizeManage($request);
        $validated = $this->validateAddress($request);

        if (!empty($validated['is_default'])) {
            CompanyAddress::where('id', '!=', $address->id)->update(['is_default' => false]);
        }

        $address->update($validated);

        return back()->with('success', 'Business address updated.');
    }

    public function setDefault(Request $request, CompanyAddress $address): RedirectResponse
    {
        $this->authorizeManage($request);
        CompanyAddress::where('is_default', true)->update(['is_default' => false]);
        $address->update(['is_default' => true]);

        return back()->with('success', "'{$address->location}' set as default business address.");
    }

    public function destroy(Request $request, CompanyAddress $address): RedirectResponse
    {
        $this->authorizeManage($request);
        if ($address->is_default) {
            return back()->withErrors(['delete' => 'Cannot delete the default business address. Set another default first.']);
        }

        $address->delete();

        return back()->with('success', 'Business address removed.');
    }

    private function authorizeManage(Request $request): void
    {
        $actor = $request->user();
        $allowed = PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_company_setting') === 'all'
            || PermissionScope::permission($actor, 'manage_attendance_setting') === 'all';

        if (!$allowed) {
            abort(403, 'You do not have permission to manage business addresses.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateAddress(Request $request): array
    {
        return $request->validate([
            'location' => ['required', 'string', 'max:150'],
            'address' => ['required', 'string', 'max:1000'],
            'tax_name' => ['nullable', 'string', 'max:80'],
            'tax_number' => ['nullable', 'string', 'max:80'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'is_default' => ['boolean'],
        ]);
    }
}
