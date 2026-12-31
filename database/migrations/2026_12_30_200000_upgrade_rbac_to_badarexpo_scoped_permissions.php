<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('permission_modules')) {
            Schema::create('permission_modules', function (Blueprint $table) {
                $table->id();
                $table->string('module_name', 80)->unique();
                $table->string('display_name', 120);
                $table->text('description')->nullable();
                $table->unsignedSmallInteger('sort_order')->default(0);
                $table->timestamps();
            });
        }

        Schema::table('roles', function (Blueprint $table) {
            if (!Schema::hasColumn('roles', 'display_name')) {
                $table->string('display_name', 120)->nullable()->after('name');
            }
        });

        Schema::table('permissions', function (Blueprint $table) {
            if (!Schema::hasColumn('permissions', 'module_id')) {
                $table->unsignedBigInteger('module_id')->nullable()->after('guard_name')->index();
            }
            if (!Schema::hasColumn('permissions', 'display_name')) {
                $table->string('display_name', 150)->nullable()->after('module_id');
            }
            if (!Schema::hasColumn('permissions', 'description')) {
                $table->string('description', 255)->nullable()->after('display_name');
            }
            if (!Schema::hasColumn('permissions', 'is_custom')) {
                $table->boolean('is_custom')->default(false)->after('description')->index();
            }
            if (!Schema::hasColumn('permissions', 'allowed_permissions')) {
                $table->json('allowed_permissions')->nullable()->after('is_custom');
            }
            if (!Schema::hasColumn('permissions', 'sort_order')) {
                $table->unsignedSmallInteger('sort_order')->default(0)->after('allowed_permissions');
            }
        });

        if (!Schema::hasTable('role_permission_scopes')) {
            Schema::create('role_permission_scopes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
                $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
                $table->string('scope', 20)->default('none'); // all | added | owned | both | none
                $table->timestamps();

                $table->unique(['role_id', 'permission_id']);
                $table->index(['role_id', 'scope']);
            });
        }

        // Recreate user_permission_scopes cleanly with permission_id + permission_name
        Schema::dropIfExists('user_permission_scopes');
        Schema::create('user_permission_scopes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('permission_id')->nullable()->constrained('permissions')->cascadeOnDelete();
            $table->string('permission_name', 120);
            $table->string('scope', 20)->default('none'); // all | added | owned | both | none
            $table->timestamps();

            $table->unique(['user_id', 'permission_name']);
            $table->index(['user_id', 'permission_id']);
        });

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'customised_permissions')) {
                $table->boolean('customised_permissions')->default(false)->after('email_notifications');
            }
        });

        Schema::table('employees', function (Blueprint $table) {
            if (!Schema::hasColumn('employees', 'added_by')) {
                $table->unsignedBigInteger('added_by')->nullable()->after('reporting_manager_id')->index();
            }
        });

        Schema::table('attendances', function (Blueprint $table) {
            if (!Schema::hasColumn('attendances', 'added_by')) {
                $table->unsignedBigInteger('added_by')->nullable()->after('user_id')->index();
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('role_permission_scopes');
        Schema::dropIfExists('user_permission_scopes');
        Schema::dropIfExists('permission_modules');
    }
};
