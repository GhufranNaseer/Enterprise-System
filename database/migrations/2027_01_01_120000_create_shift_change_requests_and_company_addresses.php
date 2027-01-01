<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('employee_shift_change_requests')) {
            Schema::create('employee_shift_change_requests', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('shift_schedule_id')->nullable()->constrained('shift_schedules')->nullOnDelete();
                $table->date('date');
                $table->foreignId('current_shift_id')->nullable()->constrained('shifts')->nullOnDelete();
                $table->foreignId('requested_shift_id')->constrained('shifts')->cascadeOnDelete();
                $table->text('reason')->nullable();
                $table->enum('status', ['waiting', 'accepted', 'rejected'])->default('waiting');
                $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'date']);
                $table->index(['status', 'date']);
            });
        }

        if (!Schema::hasTable('company_addresses')) {
            Schema::create('company_addresses', function (Blueprint $table) {
                $table->id();
                $table->string('location', 150);
                $table->text('address');
                $table->string('tax_number', 80)->nullable();
                $table->string('tax_name', 80)->nullable();
                $table->decimal('latitude', 10, 7)->nullable();
                $table->decimal('longitude', 11, 7)->nullable();
                $table->boolean('is_default')->default(false);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_shift_change_requests');
        Schema::dropIfExists('company_addresses');
    }
};
