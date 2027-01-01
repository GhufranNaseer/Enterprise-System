<?php

namespace App\Modules\Core\Settings\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\PermissionScope;
use App\Modules\Core\Settings\Models\CompanySetting;
use App\Modules\Core\Settings\Models\ModuleSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class CompanyAndSecuritySettingController extends Controller
{
    public function updateCompany(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_company_setting') !== 'all') {
            abort(403, 'You do not have permission to update company settings.');
        }

        $validated = $request->validate([
            'company_name' => ['required', 'string', 'max:150'],
            'company_email' => ['nullable', 'email', 'max:150'],
            'company_phone' => ['nullable', 'string', 'max:50'],
            'website' => ['nullable', 'string', 'max:150'],
            'timezone' => ['required', 'string', 'max:64'],
            'date_format' => ['required', 'string', 'max:32'],
            'time_format' => ['required', 'string', 'max:16'],
            'currency_code' => ['required', 'string', 'max:10'],
            'currency_symbol' => ['required', 'string', 'max:10'],
            'logo' => ['nullable', 'image', 'max:2048'],
        ]);

        $setting = CompanySetting::firstOrNew([]);
        $payload = $validated;
        unset($payload['logo']);
        if ($request->hasFile('logo')) {
            $payload['logo'] = $request->file('logo')->store('company', 'public');
        }
        $setting->fill($payload);
        $setting->save();

        return back()->with('success', 'Company & App settings saved.');
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!$actor) {
            abort(403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'unique:users,email,' . $actor->id],
            'mobile' => ['nullable', 'string', 'max:30'],
            'locale' => ['nullable', 'string', 'max:10'],
            'email_notifications' => ['boolean'],
        ]);

        $actor->update($validated);

        return back()->with('success', 'Profile settings updated.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!$actor) {
            abort(403);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (!Hash::check($validated['current_password'], $actor->password)) {
            return back()->withErrors(['current_password' => 'The current password is incorrect.']);
        }

        $actor->update(['password' => Hash::make($validated['password'])]);

        return back()->with('success', 'Password updated successfully.');
    }

    public function updateModules(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_company_setting') !== 'all') {
            abort(403, 'You do not have permission to manage module settings.');
        }

        $validated = $request->validate([
            'modules' => ['required', 'array'],
            'modules.*.module_name' => ['required', 'string', 'max:64'],
            'modules.*.display_name' => ['required', 'string', 'max:100'],
            'modules.*.is_active' => ['required', 'boolean'],
        ]);

        foreach ($validated['modules'] as $mod) {
            ModuleSetting::updateOrCreate(
                ['module_name' => $mod['module_name']],
                ['display_name' => $mod['display_name'], 'is_active' => (bool) $mod['is_active']]
            );
        }

        return back()->with('success', 'Module visibility settings updated.');
    }

    public function toggleModule(Request $request): RedirectResponse
    {
        $actor = $request->user();
        if (!PermissionScope::isSuperAdmin($actor) && PermissionScope::permission($actor, 'manage_company_setting') !== 'all') {
            abort(403, 'You do not have permission to manage module settings.');
        }

        $validated = $request->validate([
            'module_name' => ['required', 'string', 'max:64'],
            'display_name' => ['required', 'string', 'max:100'],
            'type' => ['required', 'in:admin,employee,client'],
            'is_active' => ['required', 'boolean'],
        ]);

        ModuleSetting::updateOrCreate(
            ['module_name' => $validated['module_name'], 'type' => $validated['type']],
            ['display_name' => $validated['display_name'], 'is_active' => (bool) $validated['is_active']]
        );

        return back()->with('success', "{$validated['display_name']} " . ($validated['is_active'] ? 'enabled' : 'disabled') . " for {$validated['type']}.");
    }
}
