<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('biometric_devices')) {
            Schema::create('biometric_devices', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120);
                $table->string('serial_number', 64)->unique();
                $table->string('ip_address', 45)->nullable();
                $table->string('location', 150)->nullable();
                $table->string('purpose', 40)->default('attendance'); // attendance | gate_pass
                $table->boolean('is_active')->default(true);
                $table->timestamp('last_heartbeat_at')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('employee_biometric_mappings')) {
            Schema::create('employee_biometric_mappings', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('biometric_device_id')->nullable()->constrained('biometric_devices')->nullOnDelete();
                $table->string('biometric_user_id', 64);
                $table->string('device_sn', 64)->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->unique(['biometric_user_id', 'device_sn'], 'emp_bio_uid_sn_unique');
            });
        }

        if (!Schema::hasTable('biometric_raw_logs')) {
            Schema::create('biometric_raw_logs', function (Blueprint $table) {
                $table->id();
                $table->string('device_sn', 64)->index();
                $table->string('biometric_user_id', 64)->index();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('punch_time')->index();
                $table->string('state', 20)->default('auto'); // in | out | auto
                $table->string('status', 20)->default('pending'); // pending | processed | failed
                $table->text('error_message')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('biometric_sync_histories')) {
            Schema::create('biometric_sync_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('biometric_device_id')->nullable()->constrained('biometric_devices')->nullOnDelete();
                $table->string('device_sn', 64)->nullable();
                $table->integer('records_fetched')->default(0);
                $table->integer('records_processed')->default(0);
                $table->integer('records_failed')->default(0);
                $table->string('status', 20)->default('success'); // success | partial | failed
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('biometric_sync_histories');
        Schema::dropIfExists('biometric_raw_logs');
        Schema::dropIfExists('employee_biometric_mappings');
        Schema::dropIfExists('biometric_devices');
    }
};
