<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gate_pass_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('parent_gatepass_id')->nullable();
            $table->string('parent_gatepass_number')->nullable();
            $table->unsignedBigInteger('company_id')->nullable();
            $table->unsignedBigInteger('stock_out_id')->nullable()->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->unsignedBigInteger('department_id')->nullable();
            $table->string('request_number')->unique();
            $table->date('request_date');
            $table->string('type', 30)->default('outward');
            $table->string('return_type', 30)->default('returnable');
            $table->text('purpose')->nullable();
            $table->string('from_location')->nullable();
            $table->string('to_location')->nullable();
            $table->string('vehicle_number')->nullable();
            $table->string('driver_name')->nullable();
            $table->date('expected_return_date')->nullable();
            $table->string('status', 40)->default('pending')->index();
            $table->string('qr_code')->nullable();
            $table->unsignedBigInteger('hod_id')->nullable();
            $table->unsignedBigInteger('store_id')->nullable();
            $table->unsignedBigInteger('security_id')->nullable();
            $table->text('remarks')->nullable();
            $table->text('hod_remarks')->nullable();
            $table->text('store_remarks')->nullable();
            $table->text('security_remarks')->nullable();
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('gate_pass_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('gate_pass_request_id')->constrained('gate_pass_requests')->cascadeOnDelete();
            $table->unsignedBigInteger('product_id')->nullable();
            $table->string('item_name');
            $table->decimal('quantity', 12, 2)->default(1);
            $table->decimal('returned_quantity', 12, 2)->default(0);
            $table->decimal('settled_quantity', 12, 2)->default(0);
            $table->string('unit', 30)->nullable();
            $table->string('serial_number')->nullable();
            $table->string('asset_tag')->nullable();
            $table->string('condition', 50)->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('gate_pass_returns', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('company_id')->nullable();
            $table->string('return_number')->unique();
            $table->unsignedBigInteger('parent_gatepass_id')->nullable();
            $table->string('parent_gatepass_number')->nullable();
            $table->timestamp('returned_at')->nullable();
            $table->unsignedBigInteger('received_by')->nullable();
            $table->text('remarks')->nullable();
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('gate_pass_item_returns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('return_id')->constrained('gate_pass_returns')->cascadeOnDelete();
            $table->foreignId('gate_pass_request_id')->constrained('gate_pass_requests')->cascadeOnDelete();
            $table->foreignId('gate_pass_item_id')->constrained('gate_pass_items')->cascadeOnDelete();
            $table->unsignedBigInteger('inventory_return_id')->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->decimal('quantity', 12, 2)->default(0);
            $table->string('type', 30)->default('return');
            $table->string('status', 30)->default('completed');
            $table->text('remarks')->nullable();
            $table->text('settlement_note')->nullable();
            $table->timestamps();
        });

        Schema::create('gate_pass_approval_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('gate_pass_request_id')->constrained('gate_pass_requests')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('action', 50);
            $table->text('remarks')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
        });

        Schema::create('gate_pass_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('gate_pass_request_id')->constrained('gate_pass_requests')->cascadeOnDelete();
            $table->string('file_name');
            $table->string('hash_name')->nullable();
            $table->string('size')->nullable();
            $table->string('external_link')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gate_pass_attachments');
        Schema::dropIfExists('gate_pass_approval_logs');
        Schema::dropIfExists('gate_pass_item_returns');
        Schema::dropIfExists('gate_pass_returns');
        Schema::dropIfExists('gate_pass_items');
        Schema::dropIfExists('gate_pass_requests');
    }
};
