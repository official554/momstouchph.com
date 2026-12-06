<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class InvestmentPlanSlotService
{
    public function remaining(): array
    {
        $storedSlots = DB::table('investment_plan_slots')
            ->pluck('remaining_slots', 'plan')
            ->all();
        $remaining = [];

        foreach (array_keys(config('portal.plans', [])) as $plan) {
            if (! array_key_exists($plan, $storedSlots)) {
                throw new RuntimeException('Slot inventory is missing for the '.$plan.' plan.');
            }

            $remaining[$plan] = (int) $storedSlots[$plan];
        }

        return $remaining;
    }

    public function consume(string $plan): void
    {
        $updated = DB::table('investment_plan_slots')
            ->where('plan', $plan)
            ->where('remaining_slots', '>', 0)
            ->decrement('remaining_slots');

        if ($updated === 1) {
            return;
        }

        if (! DB::table('investment_plan_slots')->where('plan', $plan)->exists()) {
            throw new RuntimeException('Slot inventory is missing for the '.$plan.' plan.');
        }

        throw ValidationException::withMessages([
            'plan' => 'No slots remain for this plan.',
        ]);
    }
}
