<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('smtp_settings')) {
            Schema::create('smtp_settings', function (Blueprint $table) {
                $table->id();
                $table->string('mail_driver', 30)->default('smtp');
                $table->string('mail_host', 150)->nullable();
                $table->string('mail_port', 10)->default('587');
                $table->string('mail_username', 150)->nullable();
                $table->string('mail_password', 255)->nullable();
                $table->string('mail_from_name', 150)->default('Badar Expo Solutions');
                $table->string('mail_from_email', 150)->default('noreply@badarexpo.com');
                $table->string('mail_encryption', 20)->default('tls');
                $table->boolean('verified')->default(false);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('email_notification_settings')) {
            Schema::create('email_notification_settings', function (Blueprint $table) {
                $table->id();
                $table->string('setting_name', 150);
                $table->string('slug', 80)->unique();
                $table->boolean('send_email')->default(true);
                $table->boolean('send_push')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('notifications')) {
            Schema::create('notifications', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->string('type');
                $table->morphs('notifiable');
                $table->text('data');
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('email_notification_settings');
        Schema::dropIfExists('smtp_settings');
    }
};
