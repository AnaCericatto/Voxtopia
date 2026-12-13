<?php

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register', function () {
    $response = $this->post(route('register.store'), registrationPayload());

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('the username is stored in lowercase', function () {
    $this->post(route('register.store'), registrationPayload(['username' => 'Ana_Builds']));

    expect(User::where('email', 'test@example.com')->firstOrFail()->username)->toBe('ana_builds');
});

test('a username that is already taken is refused, whatever its case', function () {
    User::factory()->create(['username' => 'taken']);

    $this->post(route('register.store'), registrationPayload(['username' => 'Taken']))
        ->assertSessionHasErrors('username');

    $this->assertGuest();
});

test('lists the system username as reserved', function (string $username) {
    $this->post(route('register.store'), registrationPayload(['username' => $username]))
        ->assertSessionHasErrors('username');

    $this->assertGuest();
    expect(User::count())->toBe(0);
})->with(fn () => array_map(fn (string $name) => [$name], User::RESERVED_USERNAMES));

test('a username that breaks the format is refused', function (string $username) {
    $this->post(route('register.store'), registrationPayload(['username' => $username]))
        ->assertSessionHasErrors('username');

    expect(User::count())->toBe(0);
})->with([
    'too short' => 'ab',
    'too long' => str_repeat('a', 31),
    'with a space' => 'ana builds',
    'with a dash' => 'ana-builds',
    'with an accent' => 'aná',
]);

test('a new user starts unverified and is sent the verification link', function () {
    Notification::fake();

    $this->post(route('register.store'), registrationPayload());

    $user = User::where('email', 'test@example.com')->firstOrFail();

    expect($user->hasVerifiedEmail())->toBeFalse();
    Notification::assertSentTo($user, VerifyEmail::class);
});

test('an email that is already used is refused, whatever its case', function () {
    User::factory()->create(['email' => 'test@example.com']);

    $this->post(route('register.store'), registrationPayload(['email' => 'Test@Example.com']))
        ->assertSessionHasErrors('email');

    $this->assertGuest();
    expect(User::count())->toBe(1);
});

test('the two passwords must match', function () {
    $this->post(route('register.store'), registrationPayload(['password_confirmation' => 'something-else']))
        ->assertSessionHasErrors('password');

    expect(User::count())->toBe(0);
});

test('a weak password is refused in production, a strong one is accepted', function (string $password, bool $accepted) {
    app()->detectEnvironment(fn () => 'production');
    // Outside "testing", Laravel checks the CSRF token. This test is about the password rule, not CSRF.
    $this->withoutMiddleware(PreventRequestForgery::class);
    // "uncompromised" asks haveibeenpwned.com; here it answers "never seen".
    Http::fake(['api.pwnedpasswords.com/*' => Http::response('', 200)]);

    $response = $this->post(route('register.store'), registrationPayload(['password' => $password, 'password_confirmation' => $password]));

    if ($accepted) {
        $response->assertSessionHasNoErrors();
        $this->assertAuthenticated();
    } else {
        $response->assertSessionHasErrors('password');
        $this->assertGuest();
        expect(User::count())->toBe(0);
    }
})->with([
    'too short' => ['Ab1!', false],
    'no capital letter' => ['abcdefghijk1!', false],
    'no number' => ['Abcdefghijkl!!', false],
    'no symbol' => ['Abcdefghijkl12', false],
    'strong' => ['Correct-Horse-9-Battery', true],
]);
