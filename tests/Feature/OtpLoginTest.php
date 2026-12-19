<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OtpLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_login_can_remember_device_for_thirty_days(): void
    {
        $member = User::factory()->create([
            'email' => 'remembered-member@example.test',
            'password' => bcrypt('ValidPassword123'),
        ]);
        Wallet::create(['user_id' => $member->id]);

        $this->postJson('/portal/login', [
            'email' => 'remembered-member@example.test',
            'password' => 'ValidPassword123',
            'remember_device' => true,
        ])->assertOk();

        $this->assertAuthenticatedAs($member);
        $rememberedUntil = session('remembered_until');
        $this->assertIsInt($rememberedUntil);
        $this->assertGreaterThanOrEqual(now()->addDays(29)->timestamp, $rememberedUntil);
    }

    public function test_password_login_first_creates_push_challenge_before_authentication(): void
    {
        $member = User::factory()->create([
            'email' => 'password-push@example.test',
            'password' => bcrypt('ValidPassword123'),
        ]);
        Wallet::create(['user_id' => $member->id]);
        PushSubscription::create([
            'user_id' => $member->id,
            'endpoint_hash' => hash('sha256', 'https://example.test/push/password-flow'),
            'endpoint' => 'https://example.test/push/password-flow',
            'public_key' => str_repeat('E', 87),
            'auth_token' => str_repeat('F', 22),
            'content_encoding' => 'aes128gcm',
        ]);

        $response = $this->postJson('/portal/login', [
            'email' => 'password-push@example.test',
            'password' => 'ValidPassword123',
            'remember_device' => true,
            'challenge_otp' => true,
        ]);

        $response->assertOk()->assertJsonStructure(['challenge_id', 'expires_in', 'message']);
        $this->assertGuest();

        $challengeId = $response->json('challenge_id');
        $cacheKey = 'portal:otp:'.hash('sha256', $challengeId);
        $challenge = Cache::get($cacheKey);
        $this->assertIsArray($challenge);
        $this->assertTrue($challenge['remember_device']);

        $challenge['otp_hash'] = Hash::make('654321');
        Cache::put($cacheKey, $challenge, now()->addMinutes(5));

        $this->postJson('/portal/otp/verify', [
            'challenge_id' => $challengeId,
            'otp' => '654321',
        ])->assertOk()->assertJsonPath('user.email', 'password-push@example.test');

        $this->assertAuthenticatedAs($member);
    }

    public function test_registered_member_can_request_and_verify_push_sign_in_code(): void
    {
        $member = User::factory()->create([
            'email' => 'otp-member@example.test',
            'password' => bcrypt('ValidPassword123'),
        ]);
        Wallet::create(['user_id' => $member->id]);
        PushSubscription::create([
            'user_id' => $member->id,
            'endpoint_hash' => hash('sha256', 'https://example.test/push/one'),
            'endpoint' => 'https://example.test/push/one',
            'public_key' => str_repeat('A', 87),
            'auth_token' => str_repeat('B', 22),
            'content_encoding' => 'aes128gcm',
        ]);

        $request = $this->postJson('/portal/otp/request', [
            'email' => 'otp-member@example.test',
        ]);

        $request->assertOk()->assertJsonStructure([
            'challenge_id',
            'expires_in',
            'message',
        ]);

        $challengeId = $request->json('challenge_id');
        $cacheKey = 'portal:otp:'.hash('sha256', $challengeId);
        $challenge = Cache::get($cacheKey);
        $this->assertIsArray($challenge);
        $this->assertSame($member->id, $challenge['user_id']);
        $challenge['otp_hash'] = Hash::make('123456');
        Cache::put($cacheKey, $challenge, now()->addMinutes(5));

        $this->postJson('/portal/otp/verify', [
            'challenge_id' => $challengeId,
            'otp' => '123456',
        ])->assertOk()->assertJsonPath('user.email', 'otp-member@example.test');

        $this->assertAuthenticatedAs($member);
        $this->assertNull(Cache::get('portal:otp:'.hash('sha256', $challengeId)));
    }

    public function test_ineligible_email_gets_no_otp_challenge(): void
    {
        $this->postJson('/portal/otp/request', [
            'email' => 'missing@example.test',
        ])->assertOk()->assertJsonMissing(['challenge_id']);
    }

    public function test_wrong_otp_is_rejected(): void
    {
        $member = User::factory()->create(['email' => 'wrong-otp@example.test']);
        Wallet::create(['user_id' => $member->id]);
        PushSubscription::create([
            'user_id' => $member->id,
            'endpoint_hash' => hash('sha256', 'https://example.test/push/two'),
            'endpoint' => 'https://example.test/push/two',
            'public_key' => str_repeat('C', 87),
            'auth_token' => str_repeat('D', 22),
            'content_encoding' => 'aes128gcm',
        ]);

        $request = $this->postJson('/portal/otp/request', [
            'email' => 'wrong-otp@example.test',
        ])->assertOk();

        $this->postJson('/portal/otp/verify', [
            'challenge_id' => $request->json('challenge_id'),
            'otp' => '000000',
        ])->assertStatus(422);
        $this->assertGuest();
    }
}
