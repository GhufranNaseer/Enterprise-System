<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Extend default users table to preserve legacy identity hub columns
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'status')) {
                $table->string('email')->nullable()->change();
                $table->string('status', 20)->default('active')->index()->after('password');
                $table->boolean('is_employee')->default(false)->index()->after('status');
                $table->string('mobile', 40)->nullable()->after('is_employee');
                $table->string('gender', 20)->nullable()->after('mobile');
                $table->string('salutation', 20)->nullable()->after('gender');
                $table->string('image')->nullable()->after('salutation');
                $table->string('locale', 10)->default('en')->after('image');
            }
        });

        // HR/Employees: Departments (mapped from legacy `teams`)
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->unsignedBigInteger('parent_id')->nullable()->index();
            $table->timestamps();
        });

        // HR/Employees: Designations
        Schema::create('designations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->unsignedBigInteger('parent_id')->nullable()->index();
            $table->timestamps();
        });

        // HR/Employees: Employee profiles (mapped from legacy `employee_details`)
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('employee_code', 60)->nullable()->index();
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('designation_id')->nullable()->constrained('designations')->nullOnDelete();
            $table->foreignId('reporting_manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('employment_type', 40)->nullable();
            $table->date('joining_date')->nullable()->index();
            $table->date('last_date')->nullable();
            $table->date('date_of_birth')->nullable();
            $table->date('probation_end_date')->nullable();
            $table->date('notice_period_start_date')->nullable();
            $table->date('notice_period_end_date')->nullable();
            $table->date('contract_end_date')->nullable();
            $table->date('internship_end_date')->nullable();
            $table->string('marital_status', 30)->nullable();
            $table->date('marriage_anniversary_date')->nullable();
            $table->decimal('hourly_rate', 12, 2)->nullable();
            $table->text('address')->nullable();
            $table->text('about_me')->nullable();
            $table->string('slack_username', 80)->nullable();
            $table->timestamps();
        });

        Schema::create('employee_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name');
            $table->string('filename');
            $table->string('hashname')->nullable();
            $table->timestamps();
        });

        Schema::create('employee_emergency_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('mobile', 40)->nullable();
            $table->string('relationship', 60)->nullable();
            $table->text('address')->nullable();
            $table->timestamps();
        });

        // HR/Shifts
        Schema::create('shifts', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('short_code', 20)->nullable();
            $table->string('color', 20)->default('#2563eb');
            $table->time('office_start_time');
            $table->time('office_end_time');
            $table->time('halfday_mark_time')->nullable();
            $table->unsignedInteger('late_mark_duration')->default(0);
            $table->unsignedInteger('clockin_in_day')->default(1);
            $table->unsignedInteger('early_clock_in')->nullable();
            $table->json('office_open_days')->nullable();
            $table->timestamps();
        });

        Schema::create('shift_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('shift_id')->constrained('shifts')->cascadeOnDelete();
            $table->date('date')->index();
            $table->timestamps();
            $table->unique(['user_id', 'date']);
        });

        // HR/Attendance
        Schema::create('attendance_settings', function (Blueprint $table) {
            $table->id();
            $table->time('office_start_time')->nullable();
            $table->time('office_end_time')->nullable();
            $table->time('halfday_mark_time')->nullable();
            $table->unsignedInteger('late_mark_duration')->default(0);
            $table->unsignedInteger('late_mark_count_deduction')->default(0);
            $table->unsignedInteger('half_day_count_deduction')->default(0);
            $table->unsignedInteger('clockin_in_day')->default(1);
            $table->boolean('employee_clock_in_out')->default(false);
            $table->boolean('show_clock_in_button')->default(false);
            $table->json('office_open_days')->nullable();
            $table->foreignId('default_shift_id')->nullable()->constrained('shifts')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('shift_id')->nullable()->constrained('shifts')->nullOnDelete();
            $table->dateTime('clock_in_time')->index();
            $table->dateTime('clock_out_time')->nullable();
            $table->dateTime('shift_start_time')->nullable();
            $table->dateTime('shift_end_time')->nullable();
            $table->string('clock_in_ip', 60)->nullable();
            $table->string('clock_out_ip', 60)->nullable();
            $table->string('working_from', 100)->nullable();
            $table->string('work_from_type', 40)->nullable();
            $table->string('source', 40)->nullable();
            $table->boolean('late')->default(false)->index();
            $table->boolean('half_day')->default(false)->index();
            $table->boolean('overwrite_attendance')->default(false);
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'clock_in_time']);
        });

        // HR/Holidays
        Schema::create('holidays', function (Blueprint $table) {
            $table->id();
            $table->date('date')->index();
            $table->string('occasion');
            $table->string('holiday_type', 40)->nullable();
            $table->unsignedBigInteger('event_id')->nullable();
            $table->timestamps();
        });

        // HR/Leaves
        Schema::create('leave_settings', function (Blueprint $table) {
            $table->id();
            $table->string('manager_permission', 40)->default('approved');
            $table->timestamps();
        });

        Schema::create('leave_types', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('badge_code', 20)->nullable();
            $table->string('color', 20)->default('#2563eb');
            $table->unsignedInteger('annual_quota')->default(0);
            $table->boolean('paid')->default(true);
            $table->unsignedInteger('monthly_limit')->default(0);
            $table->boolean('show_in_report_grid')->default(true);
            $table->boolean('show_in_report_csv')->default(true);
            $table->boolean('show_counter_on_create')->default(true);
            $table->unsignedInteger('effective_after')->nullable();
            $table->string('effective_type', 20)->nullable();
            $table->string('unused_leave', 30)->nullable();
            $table->boolean('encashed')->default(false);
            $table->boolean('allowed_probation')->default(true);
            $table->boolean('allowed_notice')->default(true);
            $table->json('gender')->nullable();
            $table->json('marital_status')->nullable();
            $table->json('department')->nullable();
            $table->json('designation')->nullable();
            $table->json('role')->nullable();
            $table->timestamps();
        });

        Schema::create('employee_leave_quotas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained('leave_types')->cascadeOnDelete();
            $table->decimal('allocated_days', 6, 2)->default(0);
            $table->timestamps();
            $table->unique(['user_id', 'leave_type_id']);
        });

        Schema::create('leaves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained('leave_types')->restrictOnDelete();
            $table->string('group_token', 64)->nullable()->index();
            $table->string('duration', 30)->default('single');
            $table->string('half_day_type', 30)->nullable();
            $table->date('leave_date')->index();
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->boolean('paid')->default(true);
            $table->text('approve_reason')->nullable();
            $table->text('reject_reason')->nullable();
            $table->string('manager_status_permission', 40)->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'status', 'leave_date']);
        });

        Schema::create('leave_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('leave_id')->constrained('leaves')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('filename');
            $table->string('hashname')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leave_attachments');
        Schema::dropIfExists('leaves');
        Schema::dropIfExists('employee_leave_quotas');
        Schema::dropIfExists('leave_types');
        Schema::dropIfExists('leave_settings');
        Schema::dropIfExists('holidays');
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('attendance_settings');
        Schema::dropIfExists('shift_schedules');
        Schema::dropIfExists('shifts');
        Schema::dropIfExists('employee_emergency_contacts');
        Schema::dropIfExists('employee_documents');
        Schema::dropIfExists('employees');
        Schema::dropIfExists('designations');
        Schema::dropIfExists('departments');

        Schema::table('users', function (Blueprint $table) {
            $cols = ['status', 'is_employee', 'mobile', 'gender', 'salutation', 'image', 'locale'];
            foreach ($cols as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
