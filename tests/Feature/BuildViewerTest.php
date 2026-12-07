<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// --- who can open it ---

it('opens a public or unlisted build for a guest', function (string $visibility) {
    $build = sharedBuild(User::factory()->create(), $visibility);

    $this->get(route('builds.show', $build))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/show', false)
            ->where('build.title', 'My house')
            ->where('auth.user', null));
})->with(['public', 'unlisted']);

it('answers 404 to a guest for a private build, not a redirect to the login page', function () {
    $build = sharedBuild(User::factory()->create(), 'private');

    $this->get(route('builds.show', $build))->assertNotFound();
});

it('answers 404 for a build that does not exist or was deleted', function () {
    $build = sharedBuild(User::factory()->create());
    $build->delete();

    $this->get(route('builds.show', $build))->assertNotFound();
    $this->get(route('builds.show', '01jzzzzzzzzzzzzzzzzzzzzzzz'))->assertNotFound();
});

it('opens an unlisted build for another signed-in user, also if the email is not verified', function () {
    $build = sharedBuild(User::factory()->create(), 'unlisted');

    $this->actingAs(User::factory()->unverified()->create())
        ->get(route('builds.show', $build))
        ->assertOk();
});

// --- the Edit button ---

it('tells the page that only the owner can edit', function (?string $viewer, bool $canEdit) {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, 'public');

    $user = match ($viewer) {
        'owner' => $owner,
        'other' => User::factory()->create(),
        default => null,
    };

    $request = $user === null ? $this : $this->actingAs($user);

    $request->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page->where('can.edit', $canEdit));
})->with([
    'owner' => ['owner', true],
    'other user' => ['other', false],
    'guest' => [null, false],
]);

it('still refuses the editor, saving and deleting to everyone but the owner', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $other = User::factory()->create();

    // The guest goes first: actingAs() stays in effect for the rest of the test.
    $this->get(route('builds.edit', $build))->assertRedirect(route('login'));
    $this->actingAs($other)->get(route('builds.edit', $build))->assertNotFound();
    $this->actingAs($other)->delete(route('builds.destroy', $build))->assertNotFound();
});

// --- what the page sends ---

it('sends the name and username of the author, never the email', function () {
    $owner = User::factory()->create(['name' => 'Ana', 'username' => 'ana', 'email' => 'secret@example.com']);
    $build = sharedBuild($owner);

    $response = $this->get(route('builds.show', $build));

    $response->assertInertia(fn (Assert $page) => $page
        ->where('author.name', 'Ana')
        ->where('author.username', 'ana')
        ->missing('author.email')
        ->missing('build.owner')
        ->missing('build.user_id'));

    expect($response->getContent())->not->toContain('secret@example.com');
});

// --- search engines and limits ---

it('keeps the page out of search engines', function (string $visibility) {
    $build = sharedBuild(User::factory()->create(), $visibility);

    $this->get(route('builds.show', $build))->assertHeader('X-Robots-Tag', 'noindex, nofollow');
})->with(['public', 'unlisted']);

it('limits how often a visitor can open builds', function () {
    $build = sharedBuild(User::factory()->create());

    foreach (range(1, 60) as $ignored) {
        $this->get(route('builds.show', $build));
    }

    $this->get(route('builds.show', $build))->assertTooManyRequests();
});
