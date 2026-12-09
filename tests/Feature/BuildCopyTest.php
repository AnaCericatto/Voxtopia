<?php

use App\Models\Build;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// --- making the copy ---

it('copies another user\'s build, as long as the owner allows it', function (string $visibility) {
    $source = sharedBuild(User::factory()->create(), $visibility, allowCopy: true);
    $me = User::factory()->create();

    $response = $this->actingAs($me)->post(route('builds.copy', $source));

    $copy = $me->builds()->firstOrFail();

    $response->assertRedirect(route('builds.edit', $copy));

    expect($copy->id)->not->toBe($source->id)
        ->and($copy->title)->toBe('Copy of My house')
        ->and($copy->visibility->value)->toBe('private')
        ->and($copy->allow_copy)->toBeFalse()
        ->and($copy->forked_from_id)->toBe($source->id)
        ->and($copy->data)->toEqual($source->data)
        ->and($copy->block_count)->toBe(3);
})->with(['public', 'unlisted']);

it('copies the steps and the materials too', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));

    $copy = $me->builds()->firstOrFail();

    expect($copy->steps->map(fn ($step) => [$step->position, $step->title, $step->note])->all())
        ->toEqual($source->steps->map(fn ($step) => [$step->position, $step->title, $step->note])->all())
        ->and($copy->pieces->map(fn ($piece) => [$piece->id, $piece->pivot->count])->all())
        ->toEqual($source->pieces->map(fn ($piece) => [$piece->id, $piece->pivot->count])->all());
});

it('leaves the original as it was', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $before = $source->fresh();

    $this->actingAs(User::factory()->create())->post(route('builds.copy', $source));

    $after = $source->fresh();

    expect($after->version)->toBe($before->version)
        ->and($after->visibility)->toBe($before->visibility)
        ->and($after->allow_copy)->toBeTrue()
        ->and($after->data)->toEqual($before->data)
        ->and(Build::count())->toBe(2);
});

it('cuts a long title to the limit', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $source->forceFill(['title' => str_repeat('a', 100)])->save();
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));

    $title = $me->builds()->firstOrFail()->title;

    expect(mb_strlen($title))->toBe(100)->and($title)->toStartWith('Copy of aaa');
});

// --- the owner's duplicate ---

it('lets the owner duplicate their own build, also when copies are off and the build is private', function (string $visibility) {
    $owner = User::factory()->create();
    $source = sharedBuild($owner, $visibility, allowCopy: false);

    $this->actingAs($owner)->post(route('builds.copy', $source))->assertRedirect();

    expect($owner->builds()->count())->toBe(2)
        ->and($owner->builds()->where('forked_from_id', $source->id)->count())->toBe(1);
})->with(['private', 'unlisted', 'public']);

// --- when it is refused ---

it('refuses when the owner does not allow copies, and makes nothing', function () {
    $source = sharedBuild(User::factory()->create(), 'public', allowCopy: false);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source))->assertForbidden();

    expect($me->builds()->count())->toBe(0);
});

it('answers 404 for a private build, also when copies are on', function () {
    $source = sharedBuild(User::factory()->create(), 'private', allowCopy: true);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source))->assertNotFound();

    expect($me->builds()->count())->toBe(0);
});

it('answers 404 for a build that was deleted', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $source->delete();

    $this->actingAs(User::factory()->create())->post(route('builds.copy', $source))->assertNotFound();
});

it('sends a guest to the login page', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);

    $this->post(route('builds.copy', $source))->assertRedirect(route('login'));
    $this->get(route('builds.copy.start', $source))->assertRedirect(route('login'));
});

it('refuses when the user already has the maximum number of builds', function () {
    config(['builds.limits.builds_per_user' => 1]);

    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $me = User::factory()->create();
    Build::factory()->for($me, 'owner')->create();

    $this->actingAs($me)->post(route('builds.copy', $source))->assertSessionHasErrors('limit');

    expect($me->builds()->count())->toBe(1);
});

it('limits how often a user can copy', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);
    $me = User::factory()->create();

    foreach (range(1, 10) as $ignored) {
        $this->actingAs($me)->post(route('builds.copy', $source));
    }

    $this->actingAs($me)->post(route('builds.copy', $source))->assertTooManyRequests();
});

// --- after "Log in to copy" ---

it('takes a signed-in user back to the build', function () {
    $source = sharedBuild(User::factory()->create(), allowCopy: true);

    $this->actingAs(User::factory()->create())
        ->get(route('builds.copy.start', $source))
        ->assertRedirect(route('builds.show', $source));
});

// --- what the viewer page knows ---

it('tells the page who can copy', function (?string $viewer, bool $allowed, bool $canCopy) {
    $owner = User::factory()->create();
    $source = sharedBuild($owner, 'public', allowCopy: $allowed);

    $user = match ($viewer) {
        'owner' => $owner,
        'other' => User::factory()->create(),
        default => null,
    };

    $request = $user === null ? $this : $this->actingAs($user);

    $request->get(route('builds.show', $source))
        ->assertInertia(fn (Assert $page) => $page
            ->where('can.copy', $canCopy)
            ->where('build.allow_copy', $allowed));
})->with([
    'owner, copies off' => ['owner', false, true],
    'other user, copies on' => ['other', true, true],
    'other user, copies off' => ['other', false, false],
    'guest, copies on' => [null, true, false],
    'guest, copies off' => [null, false, false],
]);

it('shows where a copy came from, while the original is visible', function () {
    $author = User::factory()->create(['name' => 'Ana', 'username' => 'ana', 'email' => 'secret@example.com']);
    $source = sharedBuild($author, 'public', allowCopy: true);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));
    $copy = $me->builds()->firstOrFail();

    $response = $this->actingAs($me)->get(route('builds.show', $copy));

    $response->assertInertia(fn (Assert $page) => $page
        ->where('copiedFrom.id', $source->id)
        ->where('copiedFrom.title', 'My house')
        ->where('copiedFrom.author.username', 'ana')
        ->missing('copiedFrom.author.email'));

    expect($response->getContent())->not->toContain('secret@example.com');
});

it('hides where a copy came from when the original is private or deleted', function (string $change) {
    $source = sharedBuild(User::factory()->create(), 'public', allowCopy: true);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));
    $copy = $me->builds()->firstOrFail();

    if ($change === 'private') {
        $source->forceFill(['visibility' => 'private'])->save();
    } else {
        $source->delete();
    }

    $this->actingAs($me)->get(route('builds.show', $copy))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('copiedFrom', null));
})->with(['private', 'deleted']);

it('shows nothing for a build that is not a copy', function () {
    $build = sharedBuild(User::factory()->create(), 'public');

    $this->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page->where('copiedFrom', null));
});

it('does not confirm that a private build exists through the way back after login', function () {
    $private = sharedBuild(User::factory()->create(), 'private', allowCopy: true);
    $missing = Build::factory()->make(['id' => '01aaaaaaaaaaaaaaaaaaaaaaaa']);

    $me = $this->actingAs(User::factory()->create());

    // The same answer for a build that exists and for one that does not.
    $me->get(route('builds.copy.start', $private))->assertNotFound();
    $me->get(route('builds.copy.start', $missing))->assertNotFound();
});
