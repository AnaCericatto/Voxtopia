<?php

use App\Models\User;

test('profile page is displayed', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('profile information can be updated', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), profilePayload(['current_password' => 'password']));

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->username)->toBe('testuser');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('email is stored in lowercase so the user can still log in', function () {
    $user = User::factory()->create();

    $this
        ->actingAs($user)
        ->patch(route('profile.update'), profilePayload(['email' => 'Test@Example.com', 'current_password' => 'password']))
        ->assertSessionHasNoErrors();

    expect($user->refresh()->email)->toBe('test@example.com');

    $this->post(route('logout'));

    $this->post(route('login.store'), [
        'email' => 'Test@Example.com',
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
});

test('email must be unique regardless of case', function () {
    User::factory()->create(['email' => 'taken@example.com']);

    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->patch(route('profile.update'), profilePayload(['email' => 'Taken@Example.com', 'current_password' => 'password']));

    $response
        ->assertSessionHasErrors('email')
        ->assertRedirect(route('profile.edit'));
});

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), profilePayload(['email' => $user->email]));

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('the username can be changed and is stored in lowercase', function () {
    $user = User::factory()->create(['username' => 'old_name']);

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['username' => 'New_Name']))
        ->assertSessionHasNoErrors();

    expect($user->refresh()->username)->toBe('new_name');
});

test('the own username can be sent again', function () {
    $user = User::factory()->create(['username' => 'same_name']);

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['username' => 'same_name']))
        ->assertSessionHasNoErrors();
});

test('a username of someone else is refused, whatever its case', function () {
    User::factory()->create(['username' => 'taken']);
    $user = User::factory()->create();

    $this->actingAs($user)
        ->from(route('profile.edit'))
        ->patch(route('profile.update'), profilePayload(['username' => 'Taken']))
        ->assertSessionHasErrors('username')
        ->assertRedirect(route('profile.edit'));
});

test('a reserved username is refused', function (string $username) {
    $user = User::factory()->create(['username' => 'before']);

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayload(['username' => $username]))
        ->assertSessionHasErrors('username');

    expect($user->refresh()->username)->toBe('before');
})->with(['admin', 'Admin', 'official', 'voxtopia']);

test('the bio can be saved and cleared', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['bio' => 'I build castles.']))
        ->assertSessionHasNoErrors();

    expect($user->refresh()->bio)->toBe('I build castles.');

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['bio' => null]))
        ->assertSessionHasNoErrors();

    expect($user->refresh()->bio)->toBeNull();
});

test('the bio can have the maximum length but not one character more', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['bio' => str_repeat('a', User::BIO_MAX_LENGTH)]))
        ->assertSessionHasNoErrors();

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayloadFor($user, ['bio' => str_repeat('a', User::BIO_MAX_LENGTH + 1)]))
        ->assertSessionHasErrors('bio');

    expect($user->refresh()->bio)->toHaveLength(User::BIO_MAX_LENGTH);
});

test('a new email address needs the current password', function () {
    $user = User::factory()->create(['email' => 'old@example.com']);

    $this->actingAs($user)
        ->from(route('profile.edit'))
        ->patch(route('profile.update'), profilePayload(['email' => 'new@example.com']))
        ->assertSessionHasErrors('current_password')
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email)->toBe('old@example.com');
});

test('a new email address is refused with the wrong password', function () {
    $user = User::factory()->create(['email' => 'old@example.com']);

    $this->actingAs($user)
        ->from(route('profile.edit'))
        ->patch(route('profile.update'), profilePayload(['email' => 'new@example.com', 'current_password' => 'wrong-password']))
        ->assertSessionHasErrors('current_password');

    expect($user->refresh()->email)->toBe('old@example.com');
});

test('the rest of the profile can change without the password', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('profile.update'), profilePayload(['email' => $user->email, 'name' => 'New Name']))
        ->assertSessionHasNoErrors();

    expect($user->refresh()->name)->toBe('New Name');
});

test('a person with an unverified email can delete the account', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    expect($user->fresh())->toBeNull();
});

test('user can delete their account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});
