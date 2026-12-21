<?php
namespace App\Http\Controllers;
use App\Models\{User, Wallet};
use App\Services\{InvestmentReminderService, MemberSignInRecorder, WebPushNotificationService};
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\{Auth, Cache, DB, Hash, Password};
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\{Rules, ValidationException};
class AuthController extends Controller
{
    public function requestOtp(Request $request): JsonResponse
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $request->validate(['email' => ['required', 'email', 'max:254']]);
        $email = (string) $request->input('email');
        $accountKey = 'portal-otp-account:' . sha1($email);
        $ipKey = 'portal-otp-ip:' . sha1((string) $request->ip());

        if (RateLimiter::tooManyAttempts($accountKey, 5) || RateLimiter::tooManyAttempts($ipKey, 30)) {
            $seconds = max(
                RateLimiter::availableIn($accountKey),
                RateLimiter::availableIn($ipKey)
            );
            return response()->json([
                'message' => 'Too many sign-in requests. Please try again in '.$seconds.' seconds.',
            ], 429, ['Retry-After' => (string) $seconds]);
        }

        RateLimiter::hit($accountKey, 300);
        RateLimiter::hit($ipKey, 300);

        $user = User::where('email', $email)->first();
        $canUsePush = $user instanceof User
            && ! $user->is_admin
            && $user->pushSubscriptions()->exists();

        if (! $canUsePush) {
            return response()->json([
                'message' => 'If this account is eligible for push sign-in, an approval will be sent to its registered device.',
            ]);
        }

        $otp = (string) random_int(100000, 999999);
        $challengeId = Str::random(64);
        Cache::put('portal:otp:'.hash('sha256', $challengeId), [
            'user_id' => $user->id,
            'email' => $email,
            'otp_hash' => Hash::make($otp),
            'attempts' => 0,
        ], now()->addMinutes(5));

        app(\App\Services\WebPushNotificationService::class)->notify(
            $user->id,
            'Your Mom’s Touch sign-in code is '.$otp.'. It expires in 5 minutes.',
            '/login',
            'Mom’s Touch sign-in',
            false,
            null,
            null,
            $challengeId,
            $otp,
        );

        return response()->json([
            'challenge_id' => $challengeId,
            'expires_in' => 300,
            'message' => 'Push approval sent. Check your trusted device.',
        ]);
    }

    public function verifyOtp(Request $request, PortalController $portal): JsonResponse
    {
        $input = $request->validate([
            'challenge_id' => ['required', 'string', 'size:64'],
            'otp' => ['required', 'string', 'regex:/\A[0-9]{6}\z/'],
        ]);

        $cacheKey = 'portal:otp:'.hash('sha256', (string) $input['challenge_id']);
        $challenge = Cache::get($cacheKey);
        if (! is_array($challenge)
            || ! isset($challenge['user_id'], $challenge['otp_hash'], $challenge['attempts'])) {
            throw ValidationException::withMessages([
                'otp' => 'This sign-in code has expired or is invalid.',
            ]);
        }

        if ((int) $challenge['attempts'] >= 5) {
            Cache::forget($cacheKey);
            throw ValidationException::withMessages([
                'otp' => 'Too many incorrect attempts. Request a new sign-in code.',
            ]);
        }

        if (! Hash::check((string) $input['otp'], (string) $challenge['otp_hash'])) {
            $challenge['attempts'] = (int) $challenge['attempts'] + 1;
            Cache::put($cacheKey, $challenge, now()->addMinutes(5));
            throw ValidationException::withMessages([
                'otp' => 'The sign-in code is incorrect.',
            ]);
        }

        $user = User::find((int) $challenge['user_id']);
        if (! $user instanceof User || $user->is_admin) {
            Cache::forget($cacheKey);
            throw ValidationException::withMessages([
                'otp' => 'This sign-in code is no longer valid.',
            ]);
        }

        Cache::forget($cacheKey);
        Auth::login($user, false);
        $request->session()->regenerate();
        $request->session()->put('authenticated_at', now()->timestamp);
        $request->session()->forget('remembered_until');
        app(MemberSignInRecorder::class)->record($request, $user);
        app(InvestmentReminderService::class)->sendIfEligible($user);

        return $portal->state($request);
    }
    public function login(Request $request, PortalController $portal): JsonResponse
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'max:128'],
            'challenge_otp' => ['sometimes', 'boolean'],
        ]);
        $rememberDevice = false;
        $challengeOtp = (bool) ($credentials['challenge_otp'] ?? false);
        unset($credentials['challenge_otp']);
        $email = (string) $credentials['email'];
        $accountKey = 'portal-login-account:' . sha1($email);
        $ipKey = 'portal-login-ip:' . sha1((string) $request->ip());

        if (RateLimiter::tooManyAttempts($accountKey, 5)) {
            return $this->loginThrottleResponse($accountKey);
        }
        if (RateLimiter::tooManyAttempts($ipKey, 30)) {
            return $this->loginThrottleResponse($ipKey);
        }

        if (!Auth::validate($credentials)) {
            RateLimiter::hit($accountKey, 60);
            if (RateLimiter::attempts($accountKey) >= 5) {
                RateLimiter::clear($accountKey);
                for ($attempt = 0; $attempt < 5; $attempt++) {
                    RateLimiter::hit($accountKey, 60);
                }
            }
            RateLimiter::hit($ipKey, 60);
            throw ValidationException::withMessages(['email' => 'The email or password is incorrect. Please try again.']);
        }
        RateLimiter::clear($accountKey);
        $user = $request->user();
        if (! $user instanceof User) {
            $user = User::where('email', $email)->first();
        }

        if ($challengeOtp
            && $user instanceof User
            && ! $user->is_admin
            && $user->pushSubscriptions()->exists()) {
            $otp = (string) random_int(100000, 999999);
            $challengeId = Str::random(64);
            Cache::put('portal:otp:'.hash('sha256', $challengeId), [
                'user_id' => $user->id,
                'email' => $email,
                'otp_hash' => Hash::make($otp),
                'attempts' => 0,
                'remember_device' => $rememberDevice,
            ], now()->addMinutes(5));

            app(WebPushNotificationService::class)->notify(
                $user->id,
                'Your Mom’s Touch sign-in code is '.$otp.'. It expires in 5 minutes.',
                '/login',
                'Mom’s Touch sign-in',
                false,
                null,
                null,
                $challengeId,
                $otp,
            );

            return response()->json([
                'challenge_id' => $challengeId,
                'expires_in' => 300,
                'message' => 'Push approval sent. Check your trusted device.',
            ]);
        }

        Auth::login($user, $rememberDevice);
        $request->session()->regenerate();
        $request->session()->put('authenticated_at', now()->timestamp);
        if ($rememberDevice) {
            $request->session()->put('remembered_until', now()->addDays(30)->timestamp);
        } else {
            $request->session()->forget('remembered_until');
        }
        if ($user instanceof User && !$user->is_admin) {
            app(MemberSignInRecorder::class)->record($request, $user);
        }
        if ($user instanceof User && ! $user->is_admin) {
            app(InvestmentReminderService::class)->sendIfEligible($user);
        }

        return $portal->state($request);
    }
    private function loginThrottleResponse(string $key): JsonResponse
    {
        $seconds = max(1, RateLimiter::availableIn($key));
        $message = 'Too many sign-in attempts. Please try again in '.$seconds.' seconds.';

        return response()->json([
            'message' => $message,
            'errors' => ['email' => [$message]],
        ], 429, [
            'Retry-After' => (string) $seconds,
            'X-RateLimit-Remaining' => '0',
        ]);
    }
    public function register(Request $request, PortalController $portal): JsonResponse
    {
        abort_unless(config('portal.registration_enabled'), 403, 'Registration is temporarily unavailable. Please check back soon.');
        $referralCode = Str::upper(trim((string) $request->input('referral_code')));
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email'))),
            'phone' => trim((string) $request->input('phone')),
            'address' => trim((string) $request->input('address')),
            'referral_code' => $referralCode === '' ? null : $referralCode,
        ]);
        $input = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:254', 'unique:users,email'],
            'referral_code' => ['required', 'string', 'max:80', 'exists:users,referral_code'],
            'phone' => [
                'required',
                'string',
                'max:30',
                'regex:/\A\+?[0-9][0-9()\s.-]{5,28}\z/',
                static function (string $attribute, mixed $value, \Closure $fail): void {
                    $digits = preg_match_all('/[0-9]/', (string) $value);
                    if ($digits === false || $digits < 7 || $digits > 15) {
                        $fail('Enter a phone number with 7 to 15 digits.');
                    }
                },
            ],
            'date_of_birth' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'address' => ['required', 'string', 'max:500'],
            'gender' => ['required', Rule::in(['Male', 'Female', 'Other', 'Prefer not to say'])],
            'marital_status' => ['required', Rule::in(['Single', 'Married', 'Widowed', 'Separated'])],
            'password' => ['required', 'confirmed', 'max:128', Rules\Password::min(8)],
            'terms_accepted' => ['accepted'],
        ]);
        $referrer = isset($input['referral_code'])
            ? User::where('referral_code', $input['referral_code'])->firstOrFail()
            : null;
        $user = DB::transaction(function () use ($input, $referrer) {
            $user = new User([
                'name' => $input['name'],
                'email' => $input['email'],
                'phone' => trim($input['phone']),
                'date_of_birth' => $input['date_of_birth'],
                'address' => $input['address'],
                'gender' => $input['gender'],
                'marital_status' => $input['marital_status'],
                'password' => Hash::make($input['password']),
                'terms_accepted_at' => now(),
                'terms_version' => config('portal.terms_version'),
            ]);
            if ($referrer) {
                $user->referrer()->associate($referrer);
            }
            $user->save();
            Wallet::create(['user_id' => $user->id]);
            return $user;
        });
        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->put('authenticated_at', now()->timestamp);
        app(MemberSignInRecorder::class)->record($request, $user);
        app(WebPushNotificationService::class)->notifyAdmins(
            'A new member has created an account. Open the member directory to view the account.',
            '/admin?tab=members',
            'New user registered'
        );

        $response = $portal->state($request);
        $payload = $response->getData(true);
        $payload['meta_pixel_complete_registration'] = true;
        return response()->json($payload);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->json(['message' => 'Signed out.', 'csrf' => csrf_token()]);
    }
    public function changePassword(Request $request, PortalController $portal): JsonResponse
    {
        $input = $request->validate([
            'current_password' => ['required', 'string', 'max:128'],
            'password' => ['required', 'confirmed', 'max:128', Rules\Password::min(8)],
        ]);
        $user = DB::transaction(function () use ($request, $input): User {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            abort_unless($user->must_change_password, 409, 'A temporary password change is not required.');
            if (! Hash::check($input['current_password'], $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => 'The temporary password is incorrect.',
                ]);
            }
            if (Hash::check($input['password'], $user->password)) {
                throw ValidationException::withMessages([
                    'password' => 'Choose a password different from the temporary password.',
                ]);
            }

            $user->forceFill([
                'password' => Hash::make($input['password']),
                'must_change_password' => false,
                'remember_token' => Str::random(60),
            ])->save();

            return $user;
        });
        $request->setUserResolver(static fn (): User => $user);
        $request->session()->regenerate();
        $request->session()->put('authenticated_at', now()->timestamp);
        $request->session()->forget('remembered_until');

        return $portal->state($request);
    }
    public function forgot(Request $request): JsonResponse
    {
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $request->validate(['email' => ['required', 'email', 'max:254']]);
        try { Password::sendResetLink($request->only('email')); }
        catch (\Throwable $exception) { report($exception); } // Keep the public response identical if delivery fails.
        return response()->json(['message' => 'If an account exists for this email, a reset link has been requested.']);
    }
    public function reset(Request $request)
    {
        $input = $request->validate([
            'token' => ['required'], 'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', 'max:128', Rules\Password::min(8)],
        ]);
        $status = Password::reset($input, function (User $user, string $password) {
            $user->forceFill([
                'password' => Hash::make($password),
                'must_change_password' => false,
                'remember_token' => Str::random(60),
            ])->save();
            event(new PasswordReset($user));
        });
        if ($status !== Password::PASSWORD_RESET) {
            return back()->withErrors(['email' => __($status)]);
        }
        return redirect('/login')->with('status', __($status));
    }
}
