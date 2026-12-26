<?php
namespace App\Http\Middleware;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
class SecurePortalResponse
{
    public function handle(Request $request, Closure $next): Response
    {
        $nonce = base64_encode(random_bytes(24));
        $request->attributes->set('csp_nonce', $nonce);
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
        $response->headers->set('Pragma', 'no-cache');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
        $scriptSources = "'self' 'nonce-{$nonce}' https://connect.facebook.net";
        $connectSources = "'self' https://connect.facebook.net https://www.facebook.com";
        $frameSources = "'self'";
        $imageSources = "'self' data: https://www.facebook.com";
        $fontSources = $request->routeIs('virtual-guide') ? "'self' data:" : "'self'";
        $response->headers->set('Content-Security-Policy', "default-src 'self'; script-src {$scriptSources}; style-src 'self' 'unsafe-inline'; img-src {$imageSources}; font-src {$fontSources}; connect-src {$connectSources}; frame-src {$frameSources}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        if (app()->environment('production') && $request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
        }
        return $response;
    }
}
