<?php

namespace App\Modules\Core\Settings\Http\Requests;

use App\Modules\Core\Models\PermissionScope;
use Illuminate\Foundation\Http\FormRequest;

class SaveLeaveTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();
        return PermissionScope::isSuperAdmin($actor)
            || PermissionScope::permission($actor, 'manage_leave_setting') === 'all';
    }

    protected function prepareForValidation(): void
    {
        if (!$this->has('annual_quota') && $this->has('no_of_leaves')) {
            $this->merge(['annual_quota' => $this->input('no_of_leaves')]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'badge_code' => ['nullable', 'string', 'max:20'],
            'color' => ['required', 'string', 'max:20'],
            'annual_quota' => ['required', 'integer', 'min:0', 'max:365'],
            'monthly_limit' => ['required', 'integer', 'min:0', 'max:31'],
            'paid' => ['boolean'],
            'show_in_report_grid' => ['boolean'],
            'show_in_report_csv' => ['boolean'],
            'show_counter_on_create' => ['boolean'],
            'effective_after' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'effective_type' => ['nullable', 'in:days,months'],
            'unused_leave' => ['nullable', 'in:carry forward,lapse,paid'],
            'encashed' => ['boolean'],
            'allowed_probation' => ['boolean'],
            'allowed_notice' => ['boolean'],
            'gender' => ['nullable', 'array'],
            'gender.*' => ['string', 'in:male,female,others'],
            'marital_status' => ['nullable', 'array'],
            'marital_status.*' => ['string', 'in:married,unmarried'],
            'department' => ['nullable', 'array'],
            'department.*' => ['numeric'],
            'designation' => ['nullable', 'array'],
            'designation.*' => ['numeric'],
            'role' => ['nullable', 'array'],
            'role.*' => ['numeric'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function normalizedPayload(): array
    {
        $validated = $this->validated();
        $toStrArrayOrNull = static function (?array $arr): ?array {
            if ($arr === null || count($arr) === 0) {
                return null;
            }
            return array_values(array_unique(array_map('strval', $arr)));
        };

        return [
            'name' => trim($validated['name']),
            'badge_code' => isset($validated['badge_code']) && trim((string) $validated['badge_code']) !== ''
                ? strtoupper(trim((string) $validated['badge_code']))
                : null,
            'color' => $validated['color'],
            'annual_quota' => (int) $validated['annual_quota'],
            'monthly_limit' => (int) $validated['monthly_limit'],
            'paid' => (bool) ($validated['paid'] ?? true),
            'show_in_report_grid' => (bool) ($validated['show_in_report_grid'] ?? true),
            'show_in_report_csv' => (bool) ($validated['show_in_report_csv'] ?? true),
            'show_counter_on_create' => (bool) ($validated['show_counter_on_create'] ?? true),
            'effective_after' => $validated['effective_after'] ?? null,
            'effective_type' => $validated['effective_type'] ?? 'days',
            'unused_leave' => $validated['unused_leave'] ?? 'carry forward',
            'encashed' => (bool) ($validated['encashed'] ?? false),
            'allowed_probation' => (bool) ($validated['allowed_probation'] ?? true),
            'allowed_notice' => (bool) ($validated['allowed_notice'] ?? true),
            'gender' => $toStrArrayOrNull($validated['gender'] ?? null),
            'marital_status' => $toStrArrayOrNull($validated['marital_status'] ?? null),
            'department' => $toStrArrayOrNull($validated['department'] ?? null),
            'designation' => $toStrArrayOrNull($validated['designation'] ?? null),
            'role' => $toStrArrayOrNull($validated['role'] ?? null),
        ];
    }
}
