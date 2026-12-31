<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leave_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('leave_settings', 'leaves_start_from')) {
                $table->string('leaves_start_from', 30)->default('joining_date')->after('manager_permission');
            }
            if (!Schema::hasColumn('leave_settings', 'year_starts_from')) {
                $table->unsignedTinyInteger('year_starts_from')->default(1)->after('leaves_start_from');
            }
        });
    }

    public function down(): void
    {
        Schema::table('leave_settings', function (Blueprint $table) {
            $drop = [];
            if (Schema::hasColumn('leave_settings', 'leaves_start_from')) {
                $drop[] = 'leaves_start_from';
            }
            if (Schema::hasColumn('leave_settings', 'year_starts_from')) {
                $drop[] = 'year_starts_from';
            }
            if ($drop !== []) {
                $table->dropColumn($drop);
            }
        });
    }
};
