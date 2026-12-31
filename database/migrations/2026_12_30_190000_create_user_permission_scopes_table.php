<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('user_permission_scopes')) {
            Schema::create('user_permission_scopes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->string('module', 60);
                $table->string('action', 30); // view | add | edit | delete
                $table->string('scope', 20)->default('none'); // all | added | owned | both | none
                $table->timestamps();

                $table->unique(['user_id', 'module', 'action']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('user_permission_scopes');
    }
};
