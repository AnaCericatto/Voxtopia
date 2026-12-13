<?php

use App\Models\User;

it('limits how often a build can be saved', function () {
    [$user, , $build] = userWithEmptyBuild();

    assertLimitedAfter(30, fn () => $this->actingAs($user)->putJson(route('builds.update', $build), []));
});

it('limits how often builds are made, and the same limit covers deleting them', function () {
    [$user, , $build] = userWithEmptyBuild();

    assertLimitedAfter(30, fn () => $this->actingAs($user)->post(route('builds.store'), []));

    $this->actingAs($user)->post(route('builds.store'), newBuildPayload())->assertTooManyRequests();
    $this->actingAs($user)->delete(route('builds.destroy', $build))->assertTooManyRequests();

    expect($build->fresh())->not->toBeNull();
});

it('limits how often the profile can be changed, and the same limit covers deleting the account', function () {
    $user = User::factory()->create();

    assertLimitedAfter(10, fn () => $this->actingAs($user)->patch(route('profile.update'), []));

    $this->actingAs($user)->patch(route('profile.update'), profilePayload())->assertTooManyRequests();
    $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password'])->assertTooManyRequests();

    expect($user->fresh())->not->toBeNull();
});

it('limits how often the password can be tried', function () {
    $user = User::factory()->create();
    $attempt = ['current_password' => 'wrong', 'password' => 'new-password', 'password_confirmation' => 'new-password'];

    assertLimitedAfter(6, fn () => $this->actingAs($user)->put(route('user-password.update'), $attempt));

    // Even the right password is refused once the limit is reached.
    $this->actingAs($user)
        ->put(route('user-password.update'), ['current_password' => 'password'] + $attempt)
        ->assertTooManyRequests();
});

it('counts each person on their own', function () {
    [$busy, , $busyBuild] = userWithEmptyBuild();
    [$other, , $otherBuild] = userWithEmptyBuild();

    assertLimitedAfter(30, fn () => $this->actingAs($busy)->putJson(route('builds.update', $busyBuild), []));

    // The same route, the same minute, another person: a real answer (422, the empty payload is invalid), not 429.
    $this->actingAs($other)->putJson(route('builds.update', $otherBuild), [])->assertUnprocessable();
});
