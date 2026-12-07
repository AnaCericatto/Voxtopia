<?php

use App\Models\User;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
});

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

test('a reserved username is refused', function (string $username) {
    $this->post(route('register.store'), registrationPayload(['username' => $username]))
        ->assertSessionHasErrors('username');

    $this->assertGuest();
    expect(User::count())->toBe(0);
})->with(['admin', 'Admin', 'official', 'voxtopia']);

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
