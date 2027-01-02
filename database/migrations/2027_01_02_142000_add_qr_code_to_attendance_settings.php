<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('attendance_settings', 'qr_code')) {
            Schema::table('attendance_settings', function (Blueprint $table) {
                $table->boolean('qr_code')->default(false)->after('show_clock_in_button');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('attendance_settings', 'qr_code')) {
            Schema::table('attendance_settings', function (Blueprint $table) {
                $table->dropColumn('qr_code');
            });
        }
    }
};
