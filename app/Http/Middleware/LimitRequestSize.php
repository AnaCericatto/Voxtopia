<?php

namespace App\Http\Middleware;

use App\Support\Builds\BuildLimits;
use Closure;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Refuses a request whose body is bigger than a build can ever be, before anything reads
 * the JSON. The limit is `builds.limits.request_bytes`.
 */
class LimitRequestSize
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $max = BuildLimits::fromConfig()->requestBytes;

        // The header can be missing (chunked uploads) or wrong, so the real body counts too.
        $length = max((int) $request->header('Content-Length', '0'), strlen($request->getContent()));

        if ($length > $max) {
            throw new PostTooLargeException;
        }

        return $next($request);
    }
}
