<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('notices')) {
            Schema::create('notices', function (Blueprint $table) {
                $table->id();
                $table->string('heading', 200);
                $table->text('description')->nullable();
                $table->string('to', 30)->default('employee'); // employee | all
                $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
                $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->index(['to', 'department_id']);
            });
        }

        if (!Schema::hasTable('notice_views')) {
            Schema::create('notice_views', function (Blueprint $table) {
                $table->id();
                $table->foreignId('notice_id')->constrained('notices')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->timestamp('read_at')->nullable();
                $table->timestamps();

                $table->unique(['notice_id', 'user_id']);
            });
        }

        if (!Schema::hasTable('company_settings')) {
            Schema::create('company_settings', function (Blueprint $table) {
                $table->id();
                $table->string('company_name', 150)->default('Badar Expo Solutions');
                $table->string('company_email', 150)->nullable();
                $table->string('company_phone', 50)->nullable();
                $table->string('website', 150)->nullable();
                $table->string('timezone', 64)->default('Asia/Karachi');
                $table->string('date_format', 32)->default('d-m-Y');
                $table->string('time_format', 16)->default('h:i a');
                $table->string('currency_code', 10)->default('PKR');
                $table->string('currency_symbol', 10)->default('Rs.');
                $table->string('logo', 255)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('module_settings')) {
            Schema::create('module_settings', function (Blueprint $table) {
                $table->id();
                $table->string('module_name', 64)->unique();
                $table->string('display_name', 100);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notice_views');
        Schema::dropIfExists('notices');
        Schema::dropIfExists('company_settings');
        Schema::dropIfExists('module_settings');
    }
};
