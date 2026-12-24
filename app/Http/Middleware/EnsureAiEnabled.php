<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Hides the photo import until `AI_ENABLED` is true: the routes answer 404, as if they did not exist,
 * so a switched-off feature is not something anyone can find or probe.
 */
class EnsureAiEnabled
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(config()->boolean('ai.enabled'), 404);

        return $next($request);
    }
}
