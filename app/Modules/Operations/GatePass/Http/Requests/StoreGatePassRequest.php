<?php

namespace App\Modules\Operations\GatePass\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreGatePassRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'request_date' => 'required|date',
            'type' => 'required|in:in,out,inward,outward',
            'return_type' => 'required|in:returnable,non-returnable,non_returnable',
            'department_id' => 'nullable|exists:teams,id',
            'purpose' => 'required|string',
            'from_location' => 'nullable|string|max:255',
            'to_location' => 'nullable|string|max:255',
            'vehicle_number' => 'nullable|string|max:100',
            'driver_name' => 'nullable|string|max:150',
            'expected_return_date' => 'nullable|date',
            'remarks' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.item_name' => 'required|string|max:255',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit' => 'nullable|string|max:30',
            'items.*.serial_number' => 'nullable|string|max:100',
            'items.*.condition' => 'nullable|string|max:50',
        ];
    }
}
