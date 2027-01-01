<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('attendance_settings', 'monthly_report')) {
                $table->boolean('monthly_report')->default(true)->after('alert_after');
            }
            if (!Schema::hasColumn('attendance_settings', 'monthly_report_roles')) {
                $table->json('monthly_report_roles')->nullable()->after('monthly_report');
            }
        });
    }

    public function down(): void
    {
        Schema::table('attendance_settings', function (Blueprint $table) {
            $cols = array_filter(['monthly_report', 'monthly_report_roles'], fn ($c) => Schema::hasColumn('attendance_settings', $c));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
