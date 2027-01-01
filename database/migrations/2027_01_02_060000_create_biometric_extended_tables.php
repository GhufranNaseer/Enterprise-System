<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('biometric_commands')) {
            Schema::create('biometric_commands', function (Blueprint $table) {
                $table->id();
                $table->foreignId('biometric_device_id')->constrained('biometric_devices')->cascadeOnDelete();
                $table->string('command', 100);
                $table->json('payload')->nullable();
                $table->string('status', 50)->default('pending');
                $table->timestamp('sent_at')->nullable();
                $table->timestamp('executed_at')->nullable();
                $table->json('response')->nullable();
                $table->timestamps();

                $table->index('status');
            });
        }

        if (!Schema::hasTable('biometric_device_heartbeats')) {
            Schema::create('biometric_device_heartbeats', function (Blueprint $table) {
                $table->id();
                $table->foreignId('biometric_device_id')->constrained('biometric_devices')->cascadeOnDelete();
                $table->timestamp('last_seen');
                $table->timestamp('device_time')->nullable();
                $table->timestamp('server_time')->useCurrent();
                $table->integer('latency')->nullable();
                $table->integer('user_count')->nullable();
                $table->integer('attendance_count')->nullable();
                $table->json('payload')->nullable();
                $table->timestamps();

                $table->index('last_seen');
            });
        }

        if (!Schema::hasTable('biometric_error_logs')) {
            Schema::create('biometric_error_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('biometric_raw_log_id')->nullable()->constrained('biometric_raw_logs')->cascadeOnDelete();
                $table->string('error_type', 100);
                $table->text('error_message');
                $table->json('payload')->nullable();
                $table->timestamp('resolved_at')->nullable();
                $table->timestamps();

                $table->index('error_type');
                $table->index('resolved_at');
            });
        }

        if (!Schema::hasTable('biometric_processed_attendances')) {
            Schema::create('biometric_processed_attendances', function (Blueprint $table) {
                $table->id();
                $table->foreignId('biometric_raw_log_id')->constrained('biometric_raw_logs')->cascadeOnDelete();
                $table->unsignedBigInteger('attendance_id');
                $table->unsignedBigInteger('processed_by')->nullable();
                $table->integer('processing_duration')->nullable();
                $table->timestamps();

                $table->index('attendance_id');
                $table->foreign('attendance_id')->references('id')->on('attendances')->cascadeOnDelete();
                $table->foreign('processed_by')->references('id')->on('users')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('biometric_processed_attendances');
        Schema::dropIfExists('biometric_error_logs');
        Schema::dropIfExists('biometric_device_heartbeats');
        Schema::dropIfExists('biometric_commands');
    }
};
