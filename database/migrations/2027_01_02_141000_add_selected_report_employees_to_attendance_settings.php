<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('attendance_settings', 'selected_report_employees')) {
            Schema::table('attendance_settings', function (Blueprint $table) {
                $table->json('selected_report_employees')->nullable()->after('monthly_report_roles');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('attendance_settings', 'selected_report_employees')) {
            Schema::table('attendance_settings', function (Blueprint $table) {
                $table->dropColumn('selected_report_employees');
            });
        }
    }
};
