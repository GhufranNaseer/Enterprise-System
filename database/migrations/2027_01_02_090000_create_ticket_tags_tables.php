<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('ticket_tag_list')) {
            Schema::create('ticket_tag_list', function (Blueprint $table) {
                $table->id();
                $table->string('tag_name');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('ticket_tags')) {
            Schema::create('ticket_tags', function (Blueprint $table) {
                $table->id();
                $table->foreignId('ticket_id')->constrained('tickets')->cascadeOnDelete();
                $table->foreignId('tag_id')->constrained('ticket_tag_list')->cascadeOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_tags');
        Schema::dropIfExists('ticket_tag_list');
    }
};
