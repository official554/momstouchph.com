<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('investment_plan_slots') || Schema::hasColumn('investment_plan_slots', 'consumed_slots')) {
            return;
        }

        Schema::table('investment_plan_slots', function (Blueprint $table): void {
            $table->unsignedInteger('consumed_slots')->default(0);
        });

        $initialSlots = ['select' => 58, 'prime' => 182, 'signature' => 269];
        foreach (DB::table('investment_plan_slots')->get(['plan', 'remaining_slots']) as $slot) {
            $consumed = max(($initialSlots[$slot->plan] ?? 0) - (int) $slot->remaining_slots, 0);

            DB::table('investment_plan_slots')
                ->where('plan', $slot->plan)
                ->update(['consumed_slots' => $consumed]);
        }
    }

    public function down(): void
    {
        // The original table migration also owns this column on newly created databases.
    }
};
