<?php

namespace App\Modules\Core\Settings\Models;

use Illuminate\Database\Eloquent\Model;

class ModuleSetting extends Model
{
    protected $table = 'module_settings';

    protected $fillable = [
        'module_name',
        'display_name',
        'type',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function defaultModules(): array
    {
        return [
            'employees' => 'Employees',
            'attendance' => 'Attendance',
            'leaves' => 'Leaves',
            'shifts' => 'Shifts & Roster',
            'holidays' => 'Holidays',
            'notices' => 'Notice Board',
            'biometric' => 'Biometric',
            'tickets' => 'Tickets',
            'gate_pass' => 'Gate Pass',
            'appreciations' => 'Appreciations',
            'reports' => 'HR Reports',
            'leads' => 'Leads & CRM',
            'clients' => 'Clients',
            'projects' => 'Projects',
            'tasks' => 'Tasks',
            'invoices' => 'Finance & Invoices',
        ];
    }
}
