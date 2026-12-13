<?php

use App\Models\User;

// Turning two-factor on and off from the security page. The login challenge is in Auth/TwoFactorChallengeTest.

beforeEach(function () {
    useTwoFactorWithConfirmation();
});

it('sends a guest to the login page', function () {
    $this->post(route('two-factor.enable'))->assertRedirect(route('login'));
    $this->delete(route('two-factor.disable'))->assertRedirect(route('login'));
});

it('asks for the password again before changing anything', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('two-factor.enable'))->assertRedirect(route('password.confirm'));

    expect($user->fresh()->two_factor_secret)->toBeNull();
});

it('turns two-factor on with a secret and eight recovery codes, not yet confirmed', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'))
        ->assertRedirect();

    $user->refresh();

    expect($user->two_factor_secret)->not->toBeNull()
        ->and($user->two_factor_confirmed_at)->toBeNull()
        ->and(json_decode(decrypt($user->two_factor_recovery_codes), true))->toHaveCount(8);
});

it('confirms two-factor with a valid code', function () {
    $user = User::factory()->create();
    $session = ['auth.password_confirmed_at' => time()];

    $this->actingAs($user)->withSession($session)->post(route('two-factor.enable'));
    $secret = decrypt($user->fresh()->two_factor_secret);

    $this->actingAs($user)->withSession($session)
        ->post(route('two-factor.confirm'), ['code' => twoFactorCode($secret)])
        ->assertSessionHasNoErrors();

    expect($user->fresh()->two_factor_confirmed_at)->not->toBeNull();
});

it('does not confirm two-factor with a wrong code', function () {
    $user = User::factory()->create();
    $session = ['auth.password_confirmed_at' => time()];

    $this->actingAs($user)->withSession($session)->post(route('two-factor.enable'));
    $secret = decrypt($user->fresh()->two_factor_secret);

    $this->actingAs($user)->withSession($session)
        ->post(route('two-factor.confirm'), ['code' => wrongTwoFactorCode($secret)])
        ->assertSessionHasErrors('code', errorBag: 'confirmTwoFactorAuthentication');

    expect($user->fresh()->two_factor_confirmed_at)->toBeNull();
});

it('turns two-factor off and forgets the secret and the codes', function () {
    [$user] = twoFactorUser();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->delete(route('two-factor.disable'))
        ->assertRedirect();

    $user->refresh();

    expect($user->two_factor_secret)->toBeNull()
        ->and($user->two_factor_recovery_codes)->toBeNull()
        ->and($user->two_factor_confirmed_at)->toBeNull();
});

it('shows the recovery codes to their owner', function () {
    [$user] = twoFactorUser();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->getJson(route('two-factor.recovery-codes'))
        ->assertOk()
        ->assertExactJson(['recovery-code-1', 'recovery-code-2']);
});

it('makes eight new recovery codes and drops the old ones', function () {
    [$user] = twoFactorUser();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post('/user/two-factor-recovery-codes')
        ->assertRedirect();

    $codes = json_decode(decrypt($user->fresh()->two_factor_recovery_codes), true);

    expect($codes)->toHaveCount(8)
        ->and($codes)->not->toContain('recovery-code-1')
        ->and($codes)->not->toContain('recovery-code-2');
});
