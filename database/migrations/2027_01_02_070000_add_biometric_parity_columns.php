<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('biometric_devices', function (Blueprint $table) {
            if (!Schema::hasColumn('biometric_devices', 'port')) {
                $table->integer('port')->default(4370)->after('ip_address');
            }
            if (!Schema::hasColumn('biometric_devices', 'timezone')) {
                $table->string('timezone', 64)->default('Asia/Karachi')->after('port');
            }
        });

        Schema::table('biometric_raw_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('biometric_raw_logs', 'device_time')) {
                $table->timestamp('device_time')->nullable()->after('punch_time');
            }
            if (!Schema::hasColumn('biometric_raw_logs', 'raw_payload')) {
                $table->json('raw_payload')->nullable()->after('error_message');
            }
        });

        Schema::table('biometric_sync_histories', function (Blueprint $table) {
            if (!Schema::hasColumn('biometric_sync_histories', 'sync_type')) {
                $table->string('sync_type', 50)->default('manual')->after('device_sn');
            }
            if (!Schema::hasColumn('biometric_sync_histories', 'started_at')) {
                $table->timestamp('started_at')->nullable()->after('sync_type');
            }
            if (!Schema::hasColumn('biometric_sync_histories', 'finished_at')) {
                $table->timestamp('finished_at')->nullable()->after('started_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('biometric_devices', function (Blueprint $table) {
            $table->dropColumn(['port', 'timezone']);
        });
        Schema::table('biometric_raw_logs', function (Blueprint $table) {
            $table->dropColumn(['device_time', 'raw_payload']);
        });
        Schema::table('biometric_sync_histories', function (Blueprint $table) {
            $table->dropColumn(['sync_type', 'started_at', 'finished_at']);
        });
    }
};
