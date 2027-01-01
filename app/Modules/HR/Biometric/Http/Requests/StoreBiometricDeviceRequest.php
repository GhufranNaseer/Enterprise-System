<?php

namespace App\Modules\HR\Biometric\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBiometricDeviceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:150',
            'serial_number' => 'required|string|max:100|unique:biometric_devices,serial_number',
            'ip_address' => 'nullable|string|max:45',
            'location' => 'nullable|string|max:150',
            'is_active' => 'boolean',
        ];
    }
}
