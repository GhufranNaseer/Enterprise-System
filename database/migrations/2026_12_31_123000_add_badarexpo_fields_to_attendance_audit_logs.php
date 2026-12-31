<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_audit_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('attendance_audit_logs', 'device_sn')) {
                $table->string('device_sn', 100)->nullable()->after('source');
            }
            if (!Schema::hasColumn('attendance_audit_logs', 'ip_address')) {
                $table->string('ip_address', 64)->nullable()->after('performed_by');
            }
            if (!Schema::hasColumn('attendance_audit_logs', 'changed_fields')) {
                $table->json('changed_fields')->nullable()->after('new_values');
            }
        });
    }

    public function down(): void
    {
        Schema::table('attendance_audit_logs', function (Blueprint $table) {
            $drop = array_filter(
                ['device_sn', 'ip_address', 'changed_fields'],
                fn (string $col) => Schema::hasColumn('attendance_audit_logs', $col)
            );
            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
