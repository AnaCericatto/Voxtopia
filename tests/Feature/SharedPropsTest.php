<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('the signed-in user is shared with only the fields the pages use', function () {
    $user = User::factory()->create(['bio' => 'Builds castles']);

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.name', $user->name)
            ->where('auth.user.username', $user->username)
            ->where('auth.user.email', $user->email)
            ->where('auth.user.bio', 'Builds castles')
            ->has('auth.user.email_verified_at')
            ->where('auth.user.avatar_url', null)
            ->missing('auth.user.avatar_path')
            ->missing('auth.user.id')
            ->missing('auth.user.password')
            ->missing('auth.user.two_factor_secret')
            ->missing('auth.user.created_at'));
});

test('a guest is shared as no user', function () {
    $this->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('auth.user', null));
});
