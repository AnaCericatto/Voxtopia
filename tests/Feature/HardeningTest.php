<?php

use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    // The pages are built by Vite; the tests only look at what the server sends.
    $this->withoutVite();
});

// --- error pages ---

it('answers an unknown address with our own error page', function () {
    $this->get('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page
            ->component('error', false)
            ->where('status', 404));
});

it('answers a 404 to an Inertia request with the error page too', function () {
    $this->withHeader('X-Inertia', 'true')->get('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertJsonPath('component', 'error')
        ->assertJsonPath('props.status', 404);
});

it('keeps JSON answers as JSON', function () {
    $this->getJson('/this-page-does-not-exist')
        ->assertNotFound()
        ->assertJsonMissingPath('component');
});

it('answers a failed action from a page with a message, so the editor keeps its work', function (int $status, string $key) {
    Route::middleware('web')->put('/_test/fails', fn () => abort($status));

    $this->withHeader('X-Inertia', 'true')->put('/_test/fails')
        ->assertRedirect()
        ->assertSessionHasErrors(['request' => __($key)]);
})->with([
    'session expired' => [419, 'errors.session_expired'],
    'too many requests' => [429, 'errors.too_many_requests'],
    'too large' => [413, 'errors.too_large'],
]);

// --- security headers ---

it('sends the security headers', function () {
    $response = $this->get(route('home'));

    $response->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy')
        ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');

    expect($response->headers->get('Content-Security-Policy'))
        ->toContain("default-src 'self'")
        ->toContain("frame-ancestors 'none'")
        ->toContain("object-src 'none'");
});

it('sends the security headers on error pages too', function () {
    $this->get('/this-page-does-not-exist')->assertHeader('X-Frame-Options', 'DENY');
});

it('does not allow every site or eval for scripts', function () {
    $policy = $this->get(route('home'))->headers->get('Content-Security-Policy');

    preg_match('/script-src ([^;]*)/', (string) $policy, $match);

    // (While the Vite dev server runs, its own address is allowed too.)
    expect($match[1])->not->toContain('*')->not->toContain('unsafe-eval');
});

it('lets the browser load profile photos from where the avatar disk serves them', function () {
    config(['filesystems.disks.public.url' => 'https://photos.example.com/storage']);

    $policy = (string) $this->get(route('home'))->headers->get('Content-Security-Policy');

    preg_match('/img-src ([^;]*)/', $policy, $match);

    expect($match[1])->toContain("'self'")->toContain('https://photos.example.com')->not->toContain('*');
});

it('asks browsers to keep to HTTPS in production, and only there', function (string $environment, bool $expected) {
    app()->detectEnvironment(fn () => $environment);

    $header = $this->get(route('home'))->headers->get('Strict-Transport-Security');

    if ($expected) {
        expect($header)->toContain('max-age=31536000')->toContain('includeSubDomains');
    } else {
        expect($header)->toBeNull();
    }
})->with([
    'production' => ['production', true],
    'local' => ['local', false],
    'testing' => ['testing', false],
]);

// --- sign-up and login pages ---

it('limits how often one address can open the sign-up and login pages', function () {
    assertLimitedAfter(30, fn () => $this->get(route('register')));

    $this->post(route('register.store'), registrationPayload())->assertTooManyRequests();
});

it('answers a 429 on a page with our own error page', function () {
    Route::middleware('web')->get('/_test/slow', fn () => abort(429));

    $this->get('/_test/slow')
        ->assertStatus(429)
        ->assertInertia(fn (Assert $page) => $page
            ->component('error', false)
            ->where('status', 429));
});
