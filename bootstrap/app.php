<?php

use App\Http\Middleware\EnsureAiEnabled;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LimitRequestSize;
use App\Http\Middleware\NoIndex;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\TrustCloudFront;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance']);

        $middleware->alias([
            'limit.size' => LimitRequestSize::class,
            'noindex' => NoIndex::class,
            'ai.enabled' => EnsureAiEnabled::class,
        ]);
        $middleware->prepend(TrustCloudFront::class);

        // Behind our own reverse proxy (Caddy, see deploy/compose.yaml) the app only sees plain HTTP
        // from the proxy. TRUSTED_PROXIES names the proxy (addresses or ranges, separated by commas),
        // so Laravel believes its X-Forwarded-* headers: HTTPS, the host and the visitor's address.
        // Empty (the default, and on your computer and in the tests) trusts nobody, so a visitor
        // cannot forge them. It is read from the real environment: Laravel has not loaded .env yet
        // when this runs, which is fine in Docker (env_file sets real variables).
        $proxies = env('TRUSTED_PROXIES'); // @phpstan-ignore larastan.noEnvCallsOutsideOfConfig

        if (is_string($proxies) && $proxies !== '') {
            $middleware->trustProxies(
                at: array_map('trim', explode(',', $proxies)),
                headers: Request::HEADER_X_FORWARDED_FOR
                    | Request::HEADER_X_FORWARDED_HOST
                    | Request::HEADER_X_FORWARDED_PORT
                    | Request::HEADER_X_FORWARDED_PROTO,
            );
        }

        $middleware->authenticateSessions();
        $middleware->append(SecurityHeaders::class);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->respond(function (Response $response, Throwable $e, Request $request): Response {
            $status = $response->getStatusCode();

            if ($request->expectsJson()) {
                return $response;
            }

            // An action from a page (a save) that failed for a reason the person can fix:
            // stay on the page and show a message, so the editor keeps the unsaved work.
            $messages = [
                413 => 'errors.too_large',
                419 => 'errors.session_expired',
                429 => 'errors.too_many_requests',
            ];

            if (isset($messages[$status]) && $request->header('X-Inertia') !== null && ! $request->isMethod('GET')) {
                return back()->withErrors(['request' => __($messages[$status])]);
            }

            if (in_array($status, [403, 404, 429, 500, 503], true) && ! ($status === 500 && config('app.debug'))) {
                return Inertia::render('error', ['status' => $status])
                    ->toResponse($request)
                    ->setStatusCode($status);
            }

            return $response;
        });
    })->create();
