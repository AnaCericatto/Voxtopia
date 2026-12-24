<?php

use Illuminate\Support\Facades\Route;

it('finds our routes, so the other tests here are not checking nothing', function () {
    expect(count(ourRoutes()))->toBeGreaterThan(10);
});

it('needs a login and a rate limit on every route that changes something', function () {
    $missing = [];

    foreach (ourRoutes() as $route) {
        if (array_diff($route->methods(), ['GET', 'HEAD']) === []) {
            continue;
        }

        $name = $route->getName() ?? $route->uri();

        if (! in_array('auth', middlewareOf($route), true)) {
            $missing[] = "{$name}: no login required";
        }

        if (! hasThrottle($route)) {
            $missing[] = "{$name}: no rate limit";
        }
    }

    expect($missing)->toBe([]);
});

it('only lets guests open the pages on the list, with a rate limit and noindex', function () {
    $open = [];

    foreach (ourRoutes() as $route) {
        if (in_array('auth', middlewareOf($route), true)) {
            continue;
        }

        $name = $route->getName() ?? $route->uri();
        $open[] = $name;

        expect(hasThrottle($route))->toBeTrue("{$name} is open to guests but has no rate limit");
        expect(in_array('noindex', middlewareOf($route), true))->toBeTrue("{$name} is open to guests but is not noindex");
    }

    expect($open)->toEqualCanonicalizing(array_keys(OPEN_TO_GUESTS));
});

it('asks for a verified email wherever people make or upload things', function (string $name) {
    $route = Route::getRoutes()->getByName($name);

    expect($route)->not->toBeNull()
        ->and(middlewareOf($route))->toContain('verified');
})->with([
    'builds.store',
    'builds.update',
    'builds.copy',
    'builds.sharing.update',
    'builds.game.update',
    'builds.tags.update',
    'builds.like.update',
    'avatar.store',
    'photo-imports.store',
]);

it('lets a person with an unverified email leave and change the password', function (string $name) {
    $route = Route::getRoutes()->getByName($name);

    expect($route)->not->toBeNull()
        ->and(middlewareOf($route))->toContain('auth')->not->toContain('verified');
})->with([
    'profile.destroy',
    'user-password.update',
    'security.edit',
]);

it('hides every photo import route behind AI_ENABLED', function () {
    $routes = array_filter(ourRoutes(), fn ($route) => str_starts_with($route->getName() ?? '', 'photo-imports.'));

    expect($routes)->not->toBeEmpty();

    foreach ($routes as $route) {
        expect(middlewareOf($route))->toContain('ai.enabled');
    }
});
