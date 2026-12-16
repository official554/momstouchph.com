<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('investment_plan_slots')) {
            return;
        }

        $slotInventory = [
            'select' => 39,
            'prime' => 74,
            'signature' => 252,
        ];

        foreach ($slotInventory as $plan => $remaining) {
            DB::table('investment_plan_slots')
                ->updateOrInsert(
                    ['plan' => $plan],
                    ['remaining_slots' => $remaining]
                );
        }
    }

    public function down(): void
    {
        // Slot inventory is operator-controlled and should not be restored automatically.
    }
};
