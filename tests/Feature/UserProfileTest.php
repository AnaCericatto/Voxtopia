<?php

use App\Models\Build;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

/** A user with a name, a username and a bio, as a profile shows them. */
function ana(): User
{
    return User::factory()->create([
        'name' => 'Ana Cericatto',
        'username' => 'ana',
        'bio' => 'I build small houses.',
        'email' => 'secret@example.com',
    ]);
}

/**
 * A build of this user with the given visibility, without going through the editor.
 *
 * @param  array<string, mixed>  $attributes
 */
function profileBuild(User $user, string $visibility, array $attributes = []): Build
{
    return Build::factory()->for($user, 'owner')->create(['visibility' => $visibility] + $attributes);
}

// --- who can see it ---

it('is open to guests', function () {
    ana();

    $this->get(route('users.show', 'ana'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('users/show')
            ->where('profile.name', 'Ana Cericatto')
            ->where('profile.username', 'ana')
            ->where('profile.bio', 'I build small houses.'));
});

it('never sends the email, or anything else private', function () {
    ana();

    $response = $this->get(route('users.show', 'ana'));

    $response->assertInertia(fn (Assert $page) => $page
        ->missing('profile.email')
        ->missing('profile.id')
        ->missing('profile.password'));

    expect($response->getContent())->not->toContain('secret@example.com');
});

it('answers 404 for a username that does not exist', function () {
    $this->get(route('users.show', 'nobody'))->assertNotFound();
});

it('finds the person whatever the case of the link', function () {
    ana();

    $this->get(route('users.show', 'ANA'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('profile.username', 'ana'));
});

it('is kept out of search engines', function () {
    ana();

    $this->get(route('users.show', 'ana'))->assertHeader('X-Robots-Tag', 'noindex, nofollow');
});

it('limits how often a visitor can open profiles', function () {
    ana();

    foreach (range(1, 60) as $ignored) {
        $this->get(route('users.show', 'ana'));
    }

    $this->get(route('users.show', 'ana'))->assertTooManyRequests();
});

// --- the builds ---

it('lists only the public builds of that person', function () {
    $ana = ana();
    profileBuild($ana, 'public', ['title' => 'Public one']);
    profileBuild($ana, 'unlisted', ['title' => 'Unlisted one']);
    profileBuild($ana, 'private', ['title' => 'Private one']);
    profileBuild($ana, 'public', ['title' => 'Deleted one'])->delete();
    profileBuild(User::factory()->create(), 'public', ['title' => 'Someone else']);

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds', 1)
            ->where('builds.0.title', 'Public one'));
});

it('sends only what a card shows', function () {
    profileBuild(ana(), 'public');

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.0', fn (Assert $build) => $build
                ->hasAll(['id', 'title', 'block_count', 'likes_count', 'created_at'])
                ->missing('data')
                ->missing('user_id')
                ->missing('visibility')));
});

it('shows a profile without builds, with the numbers at zero', function () {
    ana();

    $this->get(route('users.show', 'ana'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('builds', [])
            ->where('stats.builds', 0)
            ->where('stats.likes', 0));
});

it('counts the public builds and their likes, and nothing else', function () {
    $ana = ana();
    profileBuild($ana, 'public', ['likes_count' => 3]);
    profileBuild($ana, 'public', ['likes_count' => 4]);
    profileBuild($ana, 'unlisted', ['likes_count' => 100]);
    profileBuild($ana, 'private', ['likes_count' => 100]);

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.builds', 2)
            ->where('stats.likes', 7));
});

it('tells when the person joined', function () {
    User::factory()->create(['username' => 'ana', 'created_at' => '2026-03-15 10:00:00']);

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page->where('profile.member_since', fn ($value) => str_starts_with((string) $value, '2026-03-15')));
});

// --- the order ---

/** Three public builds: oldest and most liked, middle, and newest and least liked. */
function threeBuilds(User $user): void
{
    profileBuild($user, 'public', ['title' => 'Oldest', 'likes_count' => 9, 'created_at' => now()->subDays(3)]);
    profileBuild($user, 'public', ['title' => 'Middle', 'likes_count' => 5, 'created_at' => now()->subDays(2)]);
    profileBuild($user, 'public', ['title' => 'Newest', 'likes_count' => 1, 'created_at' => now()->subDay()]);
}

it('puts the newest first by default', function (string $url) {
    threeBuilds(ana());

    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('sort', 'newest')
        ->where('builds.0.title', 'Newest')
        ->where('builds.1.title', 'Middle')
        ->where('builds.2.title', 'Oldest'));
})->with([
    'no sort' => fn () => route('users.show', 'ana'),
    'newest' => fn () => route('users.show', ['username' => 'ana', 'sort' => 'newest']),
    'a sort that does not exist' => fn () => route('users.show', ['username' => 'ana', 'sort' => 'banana']),
]);

it('puts the most liked first when asked', function () {
    threeBuilds(ana());

    $this->get(route('users.show', ['username' => 'ana', 'sort' => 'liked']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('sort', 'liked')
            ->where('builds.0.title', 'Oldest')
            ->where('builds.1.title', 'Middle')
            ->where('builds.2.title', 'Newest'));
});

it('breaks a tie of likes with the newest build', function () {
    $ana = ana();
    profileBuild($ana, 'public', ['title' => 'Older', 'likes_count' => 2, 'created_at' => now()->subDays(2)]);
    profileBuild($ana, 'public', ['title' => 'Newer', 'likes_count' => 2, 'created_at' => now()->subDay()]);

    $this->get(route('users.show', ['username' => 'ana', 'sort' => 'liked']))
        ->assertInertia(fn (Assert $page) => $page->where('builds.0.title', 'Newer'));
});

it('answers a partial reload with just the builds', function () {
    threeBuilds(ana());

    $this->get(route('users.show', 'ana'))
        ->assertInertia(fn (Assert $page) => $page
            ->reloadOnly(['builds', 'sort'], fn (Assert $reload) => $reload
                ->has('builds', 3)
                ->missing('profile')));
});

// --- the owner looking at their own page ---

it('shows the same page to its owner', function () {
    $ana = ana();
    profileBuild($ana, 'private', ['title' => 'Only mine']);

    $this->actingAs($ana)->get(route('users.show', 'ana'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('builds', []));
});
