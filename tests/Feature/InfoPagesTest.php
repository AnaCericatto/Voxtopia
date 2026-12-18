<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('opens the page for a guest', function (string $route, string $component) {
    $this->get(route($route))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component($component)->where('auth.user', null));
})->with([
    'about' => ['about', 'about'],
    'help' => ['help', 'help'],
]);

it('opens the page for a signed-in person', function (string $route, string $component) {
    $this->actingAs(User::factory()->create())
        ->get(route($route))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    'about' => ['about', 'about'],
    'help' => ['help', 'help'],
]);

it('lets search engines list them, because the text is ours and not users\'', function (string $route) {
    $this->get(route($route))->assertHeaderMissing('X-Robots-Tag');
})->with(['about', 'help']);
