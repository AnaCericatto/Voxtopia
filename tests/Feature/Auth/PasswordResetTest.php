<?php

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

test('reset password link screen can be rendered', function () {
    $response = $this->get(route('password.request'));

    $response->assertOk();
});

test('reset password link can be requested', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class);
});

test('reset password screen can be rendered', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
        $response = $this->get(route('password.reset', $notification->token));

        $response->assertOk();

        return true;
    });
});

test('password can be reset with valid token', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    $token = Notification::sent($user, ResetPassword::class)->first()->token;

    $this->post(route('password.update'), [
        'token' => $token,
        'email' => $user->email,
        'password' => 'a-brand-new-password',
        'password_confirmation' => 'a-brand-new-password',
    ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('login'));

    // A different password from the one the factory gives. Resetting to the same one could not tell
    // "changed" from "nothing happened".
    $user->refresh();

    expect(Hash::check('a-brand-new-password', $user->password))->toBeTrue()
        ->and(Hash::check('password', $user->password))->toBeFalse();
});

test('a reset link works only once', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);
    $token = Notification::sent($user, ResetPassword::class)->first()->token;

    $this->post(route('password.update'), ['token' => $token, 'email' => $user->email, 'password' => 'first-new-password', 'password_confirmation' => 'first-new-password']);

    $this->post(route('password.update'), ['token' => $token, 'email' => $user->email, 'password' => 'second-new-password', 'password_confirmation' => 'second-new-password'])
        ->assertSessionHasErrors('email');

    expect(Hash::check('first-new-password', $user->fresh()->password))->toBeTrue();
});

test('password cannot be reset with invalid token', function () {
    $user = User::factory()->create();

    $response = $this->post(route('password.update'), [
        'token' => 'invalid-token',
        'email' => $user->email,
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ]);

    $response->assertSessionHasErrors('email');
    expect(Hash::check('password', $user->fresh()->password))->toBeTrue();
});
