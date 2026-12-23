<?php

use App\Models\User;
use Illuminate\Support\Facades\URL;
use Laravel\Fortify\Features;
use PragmaRX\Google2FA\Google2FA;

/*
|--------------------------------------------------------------------------
| Accounts: the profile and registration forms, email verification and two-factor login.
|--------------------------------------------------------------------------
*/

/**
 * The fields of the profile form.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function profilePayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Test User',
        'username' => 'testuser',
        'email' => 'test@example.com',
    ], $overrides);
}

/**
 * The profile form as this user would save it without touching the email, so the password
 * is not asked. Use `profilePayload` when the test is about changing the email.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function profilePayloadFor(User $user, array $overrides = []): array
{
    return profilePayload(array_merge(['email' => $user->email], $overrides));
}

/**
 * The fields of the registration form.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function registrationPayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Test User',
        'username' => 'testuser',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ], $overrides);
}

/**
 * A signed link to verify the email of the user. The overrides replace the id or the hash.
 *
 * @param  array<string, mixed>  $overrides
 */
function verificationUrl(User $user, array $overrides = []): string
{
    return URL::temporarySignedRoute(
        'verification.verify',
        now()->addMinutes(60),
        array_merge(['id' => $user->id, 'hash' => sha1($user->email)], $overrides),
    );
}

/** Two factor login with a confirmation step, the way the app uses it. */
function useTwoFactorWithConfirmation(): void
{
    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);
}

/**
 * A user with two-factor login on and a real secret, so a test can make a valid code. It has two
 * recovery codes, "recovery-code-1" and "recovery-code-2". Call useTwoFactorWithConfirmation() first.
 *
 * @return array{User, string} the user and the secret
 */
function twoFactorUser(): array
{
    $secret = app(Google2FA::class)->generateSecretKey();

    $user = User::factory()->withTwoFactor()->create([
        'two_factor_secret' => encrypt($secret),
        'two_factor_recovery_codes' => encrypt(json_encode(['recovery-code-1', 'recovery-code-2'])),
    ]);

    return [$user, $secret];
}

/** The password step of a login with two-factor on. It leaves the person at the challenge, signed out. */
function passwordStep(User $user): void
{
    test()->post(route('login'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('two-factor.login'));
}

/** The code an authenticator app shows right now. */
function twoFactorCode(string $secret): string
{
    return app(Google2FA::class)->getCurrentOtp($secret);
}

/** Six digits that are not valid now, nor in the windows before and after (so the test never flakes). */
function wrongTwoFactorCode(string $secret): string
{
    $engine = app(Google2FA::class);

    foreach (['000000', '111111', '222222', '333333'] as $candidate) {
        if (! $engine->verifyKey($secret, $candidate, 3)) {
            return $candidate;
        }
    }

    throw new RuntimeException('Every candidate code was valid.');
}
