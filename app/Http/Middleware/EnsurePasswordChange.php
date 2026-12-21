<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsurePasswordChange
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if (! $user?->must_change_password || $request->routeIs('portal.password.change', 'portal.logout')) {
            return $next($request);
        }

        return response()->json([
            'message' => 'Change your temporary password before continuing.',
            'must_change_password' => true,
        ], 423);
    }
}
