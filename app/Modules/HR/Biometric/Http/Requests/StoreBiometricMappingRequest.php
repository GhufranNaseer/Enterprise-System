<?php

namespace App\Modules\HR\Biometric\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBiometricMappingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => 'required|exists:users,id',
            'biometric_user_id' => 'required|string|max:64',
            'biometric_device_id' => 'nullable|exists:biometric_devices,id',
        ];
    }
}
