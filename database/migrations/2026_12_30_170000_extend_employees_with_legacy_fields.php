<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('countries')) {
            Schema::create('countries', function (Blueprint $table) {
                $table->id();
                $table->string('iso', 10)->nullable();
                $table->string('name', 100);
                $table->string('nicename', 100);
                $table->integer('phonecode')->default(0);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('skills')) {
            Schema::create('skills', function (Blueprint $table) {
                $table->id();
                $table->string('name')->unique();
                $table->timestamps();
            });
        }

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'country_id')) {
                $table->foreignId('country_id')->nullable()->after('locale')->constrained('countries')->nullOnDelete();
                $table->integer('country_phonecode')->nullable()->after('country_id');
                $table->boolean('login_allowed')->default(true)->after('country_phonecode');
                $table->boolean('email_notifications')->default(true)->after('login_allowed');
            }
        });

        Schema::table('employees', function (Blueprint $table) {
            if (!Schema::hasColumn('employees', 'extension_no')) {
                $table->string('extension_no', 40)->nullable()->after('slack_username');
                $table->string('cnic_passport', 80)->nullable()->after('extension_no');
                $table->string('father_husband_name', 150)->nullable()->after('cnic_passport');
                $table->json('skills')->nullable()->after('father_husband_name');
            }
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            foreach (['extension_no', 'cnic_passport', 'father_husband_name', 'skills'] as $col) {
                if (Schema::hasColumn('employees', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'country_id')) {
                $table->dropConstrainedForeignId('country_id');
                $table->dropColumn(['country_phonecode', 'login_allowed', 'email_notifications']);
            }
        });

        Schema::dropIfExists('skills');
        Schema::dropIfExists('countries');
    }
};
