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
        $slot = DB::table('investment_plan_slots')
            ->where('plan', $plan)
            ->lockForUpdate()
            ->first();

        if (! $slot) {
            throw new RuntimeException('Slot inventory is missing for the '.$plan.' plan.');
        }

        if ((int) $slot->remaining_slots < 1) {
            throw ValidationException::withMessages([
                'plan' => 'No slots remain for this plan.',
            ]);
        }

        $remaining = (int) $slot->remaining_slots - 1;
        $consumed = (int) $slot->consumed_slots + 1;
        $updated = DB::table('investment_plan_slots')
            ->where('plan', $plan)
            ->update([
                'remaining_slots' => $remaining,
                'consumed_slots' => $consumed,
            ]);

        if ($updated !== 1) {
            throw new RuntimeException('The '.$plan.' plan slot could not be recorded.');
        }

        if ($consumed % 10 === 0 || $remaining === 0) {
            $soldOut = $remaining === 0;
            $planName = config('portal.plans.'.$plan.'.name');
            $message = $soldOut
                ? $planName.' has sold out.'
                : $planName.' now has '.$remaining.' slots remaining.';
            $title = $soldOut ? 'Investment plan sold out' : 'Investment slot update';

            DB::afterCommit(static function () use ($message, $title): void {
                app(WebPushNotificationService::class)->notifyAdmins(
                    $message,
                    '/#/investments',
                    $title
                );
            });
        }
    }
}
