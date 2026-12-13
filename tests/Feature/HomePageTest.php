<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('renders the welcome page for a guest', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('name', config('app.name'))
            ->where('auth.user', null));
});

it('renders the same page for a signed-in user, who is shared as the user', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('auth.user.username', $user->username));
});
