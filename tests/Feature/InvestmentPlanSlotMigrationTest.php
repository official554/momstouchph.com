<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class InvestmentPlanSlotMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_legacy_slot_inventory_gains_a_consumed_counter_and_preserves_usage(): void
    {
        DB::table('investment_plan_slots')
            ->where('plan', 'select')
            ->update(['remaining_slots' => 55]);

        Schema::table('investment_plan_slots', function (Blueprint $table): void {
            $table->dropColumn('consumed_slots');
        });

        $migration = require database_path('migrations/2026_12_09_000001_add_consumed_slots_to_investment_plan_slots.php');
        $migration->up();

        $this->assertTrue(Schema::hasColumn('investment_plan_slots', 'consumed_slots'));
        $this->assertDatabaseHas('investment_plan_slots', [
            'plan' => 'select',
            'remaining_slots' => 55,
            'consumed_slots' => 3,
        ]);
    }
}
