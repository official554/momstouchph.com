<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('investment_plan_slots', function (Blueprint $table): void {
            $table->string('plan')->primary();
            $table->unsignedInteger('remaining_slots');
        });

        DB::table('investment_plan_slots')->insert([
            ['plan' => 'select', 'remaining_slots' => 58],
            ['plan' => 'prime', 'remaining_slots' => 182],
            ['plan' => 'signature', 'remaining_slots' => 269],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('investment_plan_slots');
    }
};
