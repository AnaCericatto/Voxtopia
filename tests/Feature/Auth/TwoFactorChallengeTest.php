<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// Two-factor login is on in this app (config/fortify.php), so these tests do not skip: if the feature
// were turned off by mistake, they would fail instead of quietly disappearing.

test('two factor challenge redirects to login when not authenticated', function () {
    $response = $this->get(route('two-factor.login'));

    $response->assertRedirect(route('login'));
});

test('two factor challenge can be rendered', function () {
    useTwoFactorWithConfirmation();

    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->get(route('two-factor.login'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/two-factor-challenge'),
        );
});

// --- the code from the authenticator app ---

test('a valid code finishes the login', function () {
    useTwoFactorWithConfirmation();
    [$user, $secret] = twoFactorUser();

    passwordStep($user);
    $this->assertGuest();

    $this->post(route('two-factor.login.store'), ['code' => twoFactorCode($secret)])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('dashboard', absolute: false));

    $this->assertAuthenticatedAs($user);
});

test('a wrong code is refused, leaves the person signed out, and can be tried again', function () {
    useTwoFactorWithConfirmation();
    [$user, $secret] = twoFactorUser();

    passwordStep($user);

    $this->post(route('two-factor.login.store'), ['code' => wrongTwoFactorCode($secret)])
        ->assertSessionHasErrors('code');

    $this->assertGuest();

    // The password step is still valid, so the right code works right after.
    $this->post(route('two-factor.login.store'), ['code' => twoFactorCode($secret)])
        ->assertSessionHasNoErrors();

    $this->assertAuthenticatedAs($user);
});

test('an empty code is refused', function () {
    useTwoFactorWithConfirmation();
    [$user] = twoFactorUser();

    passwordStep($user);

    $this->post(route('two-factor.login.store'), [])->assertSessionHasErrors('code');

    $this->assertGuest();
});

test('a code alone, without the password step, logs nobody in', function () {
    useTwoFactorWithConfirmation();
    [, $secret] = twoFactorUser();

    $this->post(route('two-factor.login.store'), ['code' => twoFactorCode($secret)]);

    // Whatever the answer looks like, nobody is signed in: a page that needs a login sends the person to the login page.
    $this->assertGuest();
    $this->get(route('builds.index'))->assertRedirect(route('login'));
});

// --- recovery codes ---

test('a recovery code finishes the login and is used up', function () {
    useTwoFactorWithConfirmation();
    [$user] = twoFactorUser();

    passwordStep($user);

    $this->post(route('two-factor.login.store'), ['recovery_code' => 'recovery-code-1'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('dashboard', absolute: false));

    $this->assertAuthenticatedAs($user);

    /** @var list<string> $codes */
    $codes = json_decode(decrypt($user->fresh()->two_factor_recovery_codes), true);

    // The used one is gone and replaced by a new one; the other is untouched.
    expect($codes)->toHaveCount(2)
        ->and($codes)->not->toContain('recovery-code-1')
        ->and($codes)->toContain('recovery-code-2');
});

test('a recovery code works only once', function () {
    useTwoFactorWithConfirmation();
    [$user] = twoFactorUser();

    passwordStep($user);
    $this->post(route('two-factor.login.store'), ['recovery_code' => 'recovery-code-1']);
    $this->assertAuthenticatedAs($user);

    $this->post(route('logout'));
    $this->assertGuest();

    passwordStep($user);

    $this->post(route('two-factor.login.store'), ['recovery_code' => 'recovery-code-1'])
        ->assertSessionHasErrors('recovery_code');

    $this->assertGuest();
});

test('a recovery code that is not on the list is refused', function () {
    useTwoFactorWithConfirmation();
    [$user] = twoFactorUser();

    passwordStep($user);

    $this->post(route('two-factor.login.store'), ['recovery_code' => 'not-one-of-mine'])
        ->assertSessionHasErrors('recovery_code');

    $this->assertGuest();
});
