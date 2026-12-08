<?php

namespace App\Http\Middleware;

use App\Support\Avatars;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Adds the security headers every page gets. They tell the browser what the page may do,
 * so a mistake somewhere else (a script that sneaks into a page) does less damage.
 */
class SecurityHeaders
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // A route that sets one of these headers itself keeps its own.
        foreach ($this->headers() as $name => $value) {
            if (! $response->headers->has($name)) {
                $response->headers->set($name, $value);
            }
        }

        return $response;
    }

    /**
     * @return array<string, string>
     */
    private function headers(): array
    {
        $headers = [
            // Never show this site inside another site's frame (clickjacking).
            'X-Frame-Options' => 'DENY',
            // The browser must trust the type the server says, not guess it.
            'X-Content-Type-Options' => 'nosniff',
            // Other sites only learn where a visitor came from, not the full address.
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            // Nothing here needs the camera, microphone or location.
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=()',
            // Pages from other sites that we open (or that open us) get no link to this window.
            'Cross-Origin-Opener-Policy' => 'same-origin',
            'Content-Security-Policy' => $this->contentSecurityPolicy(),
        ];

        // Only over HTTPS, or a developer on http://localhost would be locked out.
        if (app()->isProduction()) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
        }

        return $headers;
    }

    /**
     * What the page may load. Scripts only from this site. While the Vite dev server runs
     * (`vp dev`), its address is allowed too, because it serves the scripts and styles and
     * the live-reload socket.
     */
    private function contentSecurityPolicy(): string
    {
        $vite = '';
        $viteSocket = '';

        if (app()->isLocal()) {
            $vite = ' http://localhost:* http://127.0.0.1:*';
            $viteSocket = ' ws://localhost:* ws://127.0.0.1:*';
        }

        $rules = [
            "default-src 'self'",
            // 'unsafe-inline' is needed for the small theme script in the page template.
            "script-src 'self' 'unsafe-inline'".$vite,
            "style-src 'self' 'unsafe-inline'".$vite,
            // The avatar photos too, from wherever the avatar disk serves them (a CDN or bucket later).
            "img-src 'self' data: blob:".$this->avatarOrigin(),
            "font-src 'self' data:".$vite,
            "connect-src 'self'".$vite.$viteSocket,
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ];

        return implode('; ', $rules);
    }

    /**
     * The address (scheme, host and port) that profile photos are served from, with a space in
     * front, or nothing when the disk gives a path on this site. Without it, the browser would
     * refuse the photos as soon as they live on another address (a bucket, or APP_URL that
     * differs from the address in the browser).
     */
    private function avatarOrigin(): string
    {
        $parts = parse_url(Avatars::disk()->url('avatars/example.webp'));

        if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
            return '';
        }

        return ' '.$parts['scheme'].'://'.$parts['host'].(isset($parts['port']) ? ':'.$parts['port'] : '');
    }
}
