<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Makes a request that came through Amazon CloudFront look the way the visitor made it.
 *
 * CloudFront talks to this server over plain HTTP and under the server's own name, so without
 * this the app would think every visit is insecure, build http:// links, and see CloudFront's
 * address as the visitor's. Three things are fixed here:
 *
 *  1. Only requests that carry the secret header are served (the health check excepted).
 *  2. The request becomes HTTPS, under the public host from APP_URL. Links, signed URLs
 *     (the e-mail verification link) and the origin check of forms then match what the browser sees.
 *  3. The visitor's address is taken from CloudFront-Viewer-Address, which CloudFront sets itself.
 *     X-Forwarded-For is not trusted: a visitor can write anything into it, and the rate limits
 *     count by address.
 *
 * It does nothing when CLOUDFRONT_ORIGIN_SECRET is empty (your computer, the tests).
 */
class TrustCloudFront
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $secret = config('cloudfront.origin_secret');

        if (! is_string($secret) || $secret === '') {
            return $next($request);
        }

        // The container's own health check does not come through CloudFront.
        if ($request->is('up')) {
            return $next($request);
        }

        $sent = $request->header('X-Origin-Verify');

        if (! is_string($sent) || ! hash_equals($secret, $sent)) {
            abort(403);
        }

        $request->server->set('HTTPS', 'on');

        $host = parse_url(config()->string('app.url'), PHP_URL_HOST);
        $port = parse_url(config()->string('app.url'), PHP_URL_PORT);

        if (is_string($host) && $host !== '') {
            $request->headers->set('Host', is_int($port) ? $host.':'.$port : $host);
        }

        $ip = self::viewerIp($request->header('CloudFront-Viewer-Address'));

        if ($ip !== null) {
            $request->server->set('REMOTE_ADDR', $ip);
        }

        return $next($request);
    }

    /**
     * The address in "203.0.113.9:46532" or "[2001:db8::1]:46532", without the port.
     */
    public static function viewerIp(mixed $header): ?string
    {
        if (! is_string($header) || preg_match('/^\[?([0-9a-f:.]+)\]?:\d+$/i', trim($header), $matches) !== 1) {
            return null;
        }

        $ip = filter_var($matches[1], FILTER_VALIDATE_IP);

        return $ip === false ? null : $ip;
    }
}
