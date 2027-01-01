<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('attendance_settings', 'auto_clock_in')) {
                $table->boolean('auto_clock_in')->default(false)->after('show_clock_in_button');
            }
            if (!Schema::hasColumn('attendance_settings', 'auto_clock_in_location')) {
                $table->string('auto_clock_in_location', 30)->default('office')->after('auto_clock_in');
            }
            if (!Schema::hasColumn('attendance_settings', 'save_current_location')) {
                $table->boolean('save_current_location')->default(false)->after('auto_clock_in_location');
            }
            if (!Schema::hasColumn('attendance_settings', 'ip_check')) {
                $table->boolean('ip_check')->default(false)->after('save_current_location');
            }
            if (!Schema::hasColumn('attendance_settings', 'ip_address')) {
                $table->json('ip_address')->nullable()->after('ip_check');
            }
            if (!Schema::hasColumn('attendance_settings', 'radius_check')) {
                $table->boolean('radius_check')->default(false)->after('ip_address');
            }
            if (!Schema::hasColumn('attendance_settings', 'radius')) {
                $table->unsignedInteger('radius')->nullable()->after('radius_check');
            }
            if (!Schema::hasColumn('attendance_settings', 'week_start_from')) {
                $table->string('week_start_from', 5)->default('1')->after('radius');
            }
            if (!Schema::hasColumn('attendance_settings', 'allow_shift_change')) {
                $table->boolean('allow_shift_change')->default(false)->after('week_start_from');
            }
            if (!Schema::hasColumn('attendance_settings', 'alert_after_status')) {
                $table->boolean('alert_after_status')->default(true)->after('allow_shift_change');
            }
            if (!Schema::hasColumn('attendance_settings', 'alert_after')) {
                $table->unsignedInteger('alert_after')->nullable()->default(60)->after('alert_after_status');
            }
        });

        Schema::table('shift_schedules', function (Blueprint $table) {
            if (!Schema::hasColumn('shift_schedules', 'added_by')) {
                $table->unsignedBigInteger('added_by')->nullable()->after('shift_id');
            }
            if (!Schema::hasColumn('shift_schedules', 'remarks')) {
                $table->string('remarks', 500)->nullable()->after('date');
            }
        });

        Schema::table('holidays', function (Blueprint $table) {
            if (!Schema::hasColumn('holidays', 'added_by')) {
                $table->unsignedBigInteger('added_by')->nullable()->after('event_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('attendance_settings', function (Blueprint $table) {
            $cols = [
                'auto_clock_in', 'auto_clock_in_location', 'save_current_location',
                'ip_check', 'ip_address', 'radius_check', 'radius',
                'week_start_from', 'allow_shift_change', 'alert_after_status', 'alert_after',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('attendance_settings', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('shift_schedules', function (Blueprint $table) {
            foreach (['added_by', 'remarks'] as $col) {
                if (Schema::hasColumn('shift_schedules', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('holidays', function (Blueprint $table) {
            if (Schema::hasColumn('holidays', 'added_by')) {
                $table->dropColumn('added_by');
            }
        });
    }
};
