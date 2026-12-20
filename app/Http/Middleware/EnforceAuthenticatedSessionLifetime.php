<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnforceAuthenticatedSessionLifetime
{
    private const MEMBER_MAX_SESSION_AGE_SECONDS = 43200;
    private const ADMIN_MAX_SESSION_AGE_SECONDS = 86400;

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()) {
            $user = $request->user();
            $startedAt = $request->session()->get('authenticated_at');
            $now = now()->timestamp;

            if (! is_numeric($startedAt)) {
                $request->session()->put('authenticated_at', $now);
                $startedAt = $now;
            }

            $maxAge = $user->is_admin
                ? self::ADMIN_MAX_SESSION_AGE_SECONDS
                : self::MEMBER_MAX_SESSION_AGE_SECONDS;
            $memberIdleLimit = max(1, (int) config('portal.member_session_idle_minutes', 15)) * 60;
            $request->session()->forget('remembered_until');

            $lastActivityAt = $request->session()->get('authenticated_last_activity_at');

            if (
                $now - (int) $startedAt >= $maxAge
                || (! $user->is_admin && is_numeric($lastActivityAt) && $now - (int) $lastActivityAt >= $memberIdleLimit)
            ) {
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                if ($request->expectsJson()) {
                    return response()->json(['message' => 'Your session expired. Please sign in again.'], 401);
                }

                return redirect('/login');
            }

            $request->session()->put('authenticated_last_activity_at', $now);
        }

        return $next($request);
    }
}
