<?php

namespace App\Modules\HR\Biometric\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateBiometricDeviceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $id = $this->route('id');
        return [
            'name' => 'required|string|max:150',
            'serial_number' => 'required|string|max:100|unique:biometric_devices,serial_number,' . $id,
            'ip_address' => 'nullable|string|max:45',
            'location' => 'nullable|string|max:150',
            'is_active' => 'boolean',
        ];
    }
}
