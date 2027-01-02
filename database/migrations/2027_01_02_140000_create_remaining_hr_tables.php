<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('employee_skills')) {
            Schema::create('employee_skills', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->unsignedBigInteger('skill_id')->index();
                $table->timestamps();
                $table->unique(['user_id', 'skill_id']);
            });
        }

        if (!Schema::hasTable('awards')) {
            Schema::create('awards', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->text('summary')->nullable();
                $table->string('status', 20)->default('active');
                $table->string('color_code', 30)->default('#3b82f6');
                $table->string('icon', 50)->default('award');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('appreciations')) {
            Schema::create('appreciations', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('award_id')->index();
                $table->unsignedBigInteger('award_to')->index();
                $table->date('award_date');
                $table->text('summary')->nullable();
                $table->unsignedBigInteger('added_by')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('passport_details')) {
            Schema::create('passport_details', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('passport_number');
                $table->date('issue_date')->nullable();
                $table->date('expiry_date')->nullable();
                $table->unsignedBigInteger('country_id')->nullable();
                $table->string('file')->nullable();
                $table->unsignedBigInteger('added_by')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('visa_details')) {
            Schema::create('visa_details', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('visa_number');
                $table->date('issue_date')->nullable();
                $table->date('expiry_date')->nullable();
                $table->unsignedBigInteger('country_id')->nullable();
                $table->string('file')->nullable();
                $table->unsignedBigInteger('added_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('visa_details');
        Schema::dropIfExists('passport_details');
        Schema::dropIfExists('appreciations');
        Schema::dropIfExists('awards');
        Schema::dropIfExists('employee_skills');
    }
};
