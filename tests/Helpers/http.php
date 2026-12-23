<?php

use Illuminate\Routing\Route as LaravelRoute;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;

/*
|--------------------------------------------------------------------------
| Routes and requests: what our controllers expose, rate limit checks, CloudFront headers.
|--------------------------------------------------------------------------
*/

/**
 * The routes of our own controllers (not the ones the login package adds). Looking at every
 * route is the point: a route added later with no login or no rate limit makes this fail,
 * so it cannot go out by mistake.
 *
 * @return list<LaravelRoute>
 */
function ourRoutes(): array
{
    return array_values(array_filter(
        Route::getRoutes()->getRoutes(),
        fn (LaravelRoute $route) => str_starts_with($route->getActionName(), 'App\\Http\\Controllers\\'),
    ));
}

/** @return list<string> */
function middlewareOf(LaravelRoute $route): array
{
    return array_map('strval', $route->gatherMiddleware());
}

function hasThrottle(LaravelRoute $route): bool
{
    return array_filter(middlewareOf($route), fn (string $name) => str_starts_with($name, 'throttle:')) !== [];
}

/** The pages that anyone can open without logging in, and why that is fine. */
const OPEN_TO_GUESTS = [
    'builds.show' => 'the viewer: BuildPolicy::view answers 404 for private builds',
    'users.show' => 'public profiles: only public builds and no email',
    'explore' => 'the search page: only public builds, filters read from the address and never trusted',
];

/**
 * Sends the same request again and again and checks that the limit is exactly where it should be:
 * the first $allowed requests are answered and the next one gets 429. Checking only "the next one
 * is refused" would also pass for a limit of 1 or 5 when the code says 30.
 *
 * @param  Closure(): TestResponse  $send
 */
function assertLimitedAfter(int $allowed, Closure $send): void
{
    foreach (range(1, $allowed) as $number) {
        expect($send()->status())->not->toBe(429, "request {$number} was limited, but {$allowed} are allowed");
    }

    expect($send()->status())->toBe(429, 'request '.($allowed + 1).' was not limited');
}

/**
 * The headers CloudFront adds to a request, plus the Host of the server behind it.
 *
 * @param  array<string, string>  $extra
 * @return array<string, string>
 */
function viaCloudFront(string $viewer = '203.0.113.9:46532', array $extra = []): array
{
    return [
        'X-Origin-Verify' => 'a-long-secret',
        'CloudFront-Viewer-Address' => $viewer,
        'Host' => 'ec2-1-2-3-4.compute-1.amazonaws.com',
        ...$extra,
    ];
}
