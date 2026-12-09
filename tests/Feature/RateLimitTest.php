<?php

use App\Models\User;

/*
| Each test uses up the limit with requests that fail validation (they still count), then checks
| the next one is refused. RouteInventoryTest only checks that a limit is on a route; these
| check that it really stops someone.
*/

it('limits how often a build can be saved', function () {
    [$user, , $build] = userWithEmptyBuild();

    foreach (range(1, 30) as $ignored) {
        $this->actingAs($user)->putJson(route('builds.update', $build), []);
    }

    $this->actingAs($user)->putJson(route('builds.update', $build), [])->assertTooManyRequests();
});

it('limits how often builds are made, and the same limit covers deleting them', function () {
    [$user, , $build] = userWithEmptyBuild();

    foreach (range(1, 30) as $ignored) {
        $this->actingAs($user)->post(route('builds.store'), []);
    }

    $this->actingAs($user)->post(route('builds.store'), newBuildPayload())->assertTooManyRequests();
    $this->actingAs($user)->delete(route('builds.destroy', $build))->assertTooManyRequests();

    expect($build->fresh())->not->toBeNull();
});

it('limits how often the profile can be changed, and the same limit covers deleting the account', function () {
    $user = User::factory()->create();

    foreach (range(1, 10) as $ignored) {
        $this->actingAs($user)->patch(route('profile.update'), []);
    }

    $this->actingAs($user)->patch(route('profile.update'), profilePayload())->assertTooManyRequests();
    $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password'])->assertTooManyRequests();

    expect($user->fresh())->not->toBeNull();
});

it('limits how often the password can be tried', function () {
    $user = User::factory()->create();
    $attempt = ['current_password' => 'wrong', 'password' => 'new-password', 'password_confirmation' => 'new-password'];

    foreach (range(1, 6) as $ignored) {
        $this->actingAs($user)->put(route('user-password.update'), $attempt);
    }

    $this->actingAs($user)
        ->put(route('user-password.update'), ['current_password' => 'password'] + $attempt)
        ->assertTooManyRequests();
});

it('counts each person on their own', function () {
    [$busy, , $build] = userWithEmptyBuild();
    $other = User::factory()->create();

    foreach (range(1, 31) as $ignored) {
        $this->actingAs($busy)->putJson(route('builds.update', $build), []);
    }

    $this->actingAs($other)->post(route('builds.store'), newBuildPayload())->assertSessionHasNoErrors();
});
