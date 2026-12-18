<?php
namespace App\Services;

use App\Models\{User, Wallet, WalletTransaction};
use Illuminate\Support\Str;

class ReferralIncentiveService
{
    public function credit(User $member, int $capitalCents, string $planName, string $requestId): int
    {
        if (! $member->referrer_id) {
            return 0;
        }

        $bonusCents = intdiv(
            $capitalCents * config('portal.referral_incentive_basis_points') + 5000,
            10000
        );

        if ($bonusCents <= 0) {
            return 0;
        }

        $fingerprint = hash('sha256', 'referral_bonus|'.$member->id.'|'.$requestId);
        $wallet = Wallet::where('user_id', $member->referrer_id)->lockForUpdate()->firstOrFail();
        if (WalletTransaction::where('user_id', $member->referrer_id)
            ->where('request_fingerprint', $fingerprint)
            ->exists()) {
            return 0;
        }

        $wallet->balance_cents += $bonusCents;
        $wallet->save();

        WalletTransaction::create([
            'reference' => (string) Str::uuid(),
            'user_id' => $member->referrer_id,
            'request_id' => (string) Str::uuid(),
            'request_fingerprint' => $fingerprint,
            'type' => 'referral_bonus',
            'description' => '5% referral incentive · '.$planName.' allocation',
            'amount_cents' => $bonusCents,
            'balance_after_cents' => $wallet->balance_cents,
            'status' => 'completed',
        ]);

        return $bonusCents;
    }
}
