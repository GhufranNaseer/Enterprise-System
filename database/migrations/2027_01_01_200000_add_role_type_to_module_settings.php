<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('module_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('module_settings', 'type')) {
                $table->string('type', 20)->default('admin')->after('display_name');
            }
        });

        try {
            Schema::table('module_settings', function (Blueprint $table) {
                $table->dropUnique('module_settings_module_name_unique');
            });
        } catch (\Throwable) {
            // Index may already be dropped
        }

        Schema::table('module_settings', function (Blueprint $table) {
            $table->unique(['module_name', 'type'], 'module_settings_name_type_unique');
        });
    }

    public function down(): void
    {
        Schema::table('module_settings', function (Blueprint $table) {
            $table->dropUnique('module_settings_name_type_unique');
            $table->unique('module_name', 'module_settings_module_name_unique');
            if (Schema::hasColumn('module_settings', 'type')) {
                $table->dropColumn('type');
            }
        });
    }
};
