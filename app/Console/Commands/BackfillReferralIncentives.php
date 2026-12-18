<?php
namespace App\Console\Commands;

use App\Models\{AdminAction, User, WalletTransaction};
use App\Services\ReferralIncentiveService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class BackfillReferralIncentives extends Command
{
    protected $signature = 'portal:backfill-referral-incentives {--apply : Credit missing referral incentives}';
    protected $description = 'Backfill missing referral incentives for admin-assigned plans';

    public function handle(ReferralIncentiveService $incentives): int
    {
        $eligible = 0;
        $credited = 0;

        AdminAction::query()
            ->where('action', 'plan_assigned')
            ->whereNotNull('user_id')
            ->with('user')
            ->chunkById(100, function ($actions) use ($incentives, &$eligible, &$credited): void {
                foreach ($actions as $action) {
                    $member = $action->user;
                    if (! $member?->referrer_id || ! WalletTransaction::where('user_id', $member->id)
                        ->where('request_id', $action->request_id)
                        ->where('type', 'plan_grant')
                        ->where('status', 'completed')
                        ->exists()) {
                        continue;
                    }

                    $fingerprint = hash('sha256', 'referral_bonus|'.$member->id.'|'.$action->request_id);
                    if (WalletTransaction::where('user_id', $member->referrer_id)
                        ->where('request_fingerprint', $fingerprint)
                        ->exists()) {
                        continue;
                    }

                    $eligible++;
                    if (! $this->option('apply')) {
                        continue;
                    }

                    $amount = DB::transaction(function () use ($action, $incentives): int {
                        $lockedAction = AdminAction::whereKey($action->id)->lockForUpdate()->firstOrFail();
                        $member = User::whereKey($lockedAction->user_id)->firstOrFail();
                        $planGrant = WalletTransaction::where('user_id', $member->id)
                            ->where('request_id', $lockedAction->request_id)
                            ->where('type', 'plan_grant')
                            ->where('status', 'completed')
                            ->firstOrFail();

                        return $incentives->credit(
                            $member,
                            $planGrant->amount_cents,
                            (string) ($lockedAction->metadata['plan_name'] ?? 'Investment plan'),
                            $lockedAction->request_id
                        );
                    }, 3);

                    if ($amount > 0) {
                        $credited++;
                    }
                }
            });

        if ($this->option('apply')) {
            $this->info("Credited {$credited} missing referral incentive(s).");
        } else {
            $this->info("Dry run: {$eligible} missing referral incentive(s) would be credited. Use --apply to post them.");
        }

        return self::SUCCESS;
    }
}
