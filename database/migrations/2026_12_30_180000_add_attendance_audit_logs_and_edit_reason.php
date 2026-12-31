<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('attendances', 'edit_reason')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->text('edit_reason')->nullable()->after('longitude');
            });
        }

        if (!Schema::hasTable('attendance_audit_logs')) {
            Schema::create('attendance_audit_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('attendance_id')->nullable()->constrained('attendances')->nullOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('action', 40); // created | updated | deleted | bulk_marked | imported
                $table->string('source', 40)->default('web');
                $table->text('reason')->nullable();
                $table->json('old_values')->nullable();
                $table->json('new_values')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'created_at']);
                $table->index(['attendance_id', 'created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_audit_logs');

        if (Schema::hasColumn('attendances', 'edit_reason')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->dropColumn('edit_reason');
            });
        }
    }
};
