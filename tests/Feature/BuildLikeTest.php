<?php

use App\Actions\Builds\SetLike;
use App\Models\Build;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

// --- liking ---

it('likes a public build', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    $this->actingAs($me)->put(route('builds.like.update', $build))->assertRedirect();

    expect($build->fresh()->likes_count)->toBe(1)
        ->and(likeRows($build))->toBe(1)
        ->and($build->likers()->whereKey($me->id)->exists())->toBeTrue();
});

it('counts a repeated like once', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    $this->actingAs($me)->put(route('builds.like.update', $build));
    $this->actingAs($me)->put(route('builds.like.update', $build));
    $this->actingAs($me)->put(route('builds.like.update', $build));

    expect($build->fresh()->likes_count)->toBe(1)->and(likeRows($build))->toBe(1);
});

it('counts one like per person', function () {
    $build = sharedBuild(User::factory()->create(), 'public');

    foreach (User::factory()->count(3)->create() as $person) {
        $this->actingAs($person)->put(route('builds.like.update', $build));
    }

    expect($build->fresh()->likes_count)->toBe(3)->and(likeRows($build))->toBe(3);
});

it('does not change the version or the edited date', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $before = $build->fresh();

    $this->travel(1)->hour();
    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $build));

    $after = $build->fresh();

    expect($after->version)->toBe($before->version)
        ->and((string) $after->updated_at)->toBe((string) $before->updated_at);
});

// --- taking the like back ---

it('takes the like back', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    $this->actingAs($me)->put(route('builds.like.update', $build));
    $this->actingAs($me)->delete(route('builds.like.destroy', $build))->assertRedirect();

    expect($build->fresh()->likes_count)->toBe(0)->and(likeRows($build))->toBe(0);
});

it('never takes the counter below zero', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    $this->actingAs($me)->delete(route('builds.like.destroy', $build));
    $this->actingAs($me)->delete(route('builds.like.destroy', $build));

    expect($build->fresh()->likes_count)->toBe(0);
});

it('only removes the like of the person asking', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $a = User::factory()->create();
    $b = User::factory()->create();

    $this->actingAs($a)->put(route('builds.like.update', $build));
    $this->actingAs($b)->put(route('builds.like.update', $build));
    $this->actingAs($a)->delete(route('builds.like.destroy', $build));

    expect($build->fresh()->likes_count)->toBe(1)
        ->and($build->likers()->whereKey($b->id)->exists())->toBeTrue();
});

it('keeps the counter equal to the rows after any mix of requests', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $people = User::factory()->count(4)->create();
    $setLike = app(SetLike::class);

    foreach ([[0, true], [1, true], [0, true], [2, true], [1, false], [1, false], [3, false], [0, false], [3, true], [2, true]] as [$who, $liked]) {
        $setLike->handle($build, $people[$who], $liked);
    }

    expect($build->fresh()->likes_count)->toBe(likeRows($build))->and(likeRows($build))->toBe(2);
});

it('lets the database refuse a second like of the same person', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();
    $row = ['user_id' => $me->id, 'build_id' => $build->id, 'created_at' => now()];

    DB::table('likes')->insert($row);

    expect(fn () => DB::table('likes')->insert($row))->toThrow(QueryException::class);
});

// --- when it is refused ---

it('sends a guest to the login page', function () {
    $build = sharedBuild(User::factory()->create(), 'public');

    $this->put(route('builds.like.update', $build))->assertRedirect(route('login'));
    $this->delete(route('builds.like.destroy', $build))->assertRedirect(route('login'));
    $this->get(route('builds.like.start', $build))->assertRedirect(route('login'));
});

it('answers 404 for a build that is not public, and likes nothing', function (string $visibility) {
    $build = sharedBuild(User::factory()->create(), $visibility);

    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $build))->assertNotFound();

    expect($build->fresh()->likes_count)->toBe(0)->and(likeRows($build))->toBe(0);
})->with(['private', 'unlisted']);

it('answers 404 for a build that was deleted', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $build->delete();

    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $build))->assertNotFound();
});

it('refuses the owner, who cannot like their own build', function () {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, 'public');

    $this->actingAs($owner)->put(route('builds.like.update', $build))->assertForbidden();

    expect($build->fresh()->likes_count)->toBe(0);
});

it('does not confirm that a private build exists when someone tries to remove a like', function () {
    $build = sharedBuild(User::factory()->create(), 'private');

    $this->actingAs(User::factory()->create())->delete(route('builds.like.destroy', $build))->assertNotFound();
});

it('limits how often a user can like', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    foreach (range(1, 60) as $ignored) {
        $this->actingAs($me)->put(route('builds.like.update', $build));
    }

    $this->actingAs($me)->put(route('builds.like.update', $build))->assertTooManyRequests();
});

it('takes a signed-in user back to the build', function () {
    $build = sharedBuild(User::factory()->create(), 'public');

    $this->actingAs(User::factory()->create())
        ->get(route('builds.like.start', $build))
        ->assertRedirect(route('builds.show', $build));
});

// --- what the pages know ---

it('tells the viewer how many likes there are, and whether you liked', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $me = User::factory()->create();

    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $build));
    $this->actingAs($me)->put(route('builds.like.update', $build));

    $this->actingAs($me)->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->where('likes.count', 2)
            ->where('likes.liked', true));

    $this->actingAs(User::factory()->create())->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->where('likes.count', 2)
            ->where('likes.liked', false));
});

it('shows the count to a guest, who has not liked', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    app(SetLike::class)->handle($build, User::factory()->create(), true);

    $this->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->where('likes.count', 1)
            ->where('likes.liked', false)
            ->where('can.like', false));
});

it('answers the Like button with just the likes', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    app(SetLike::class)->handle($build, User::factory()->create(), true);

    $this->actingAs(User::factory()->create())->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->reloadOnly('likes', fn (Assert $reload) => $reload
                ->where('likes.count', 1)
                ->missing('build')));
});

it('tells the page who can like', function (string $visibility, string $who, bool $canLike) {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, $visibility);

    $user = $who === 'owner' ? $owner : User::factory()->create();

    $this->actingAs($user)->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page->where('can.like', $canLike));
})->with([
    'other, public' => ['public', 'other', true],
    'owner, public' => ['public', 'owner', false],
    'other, unlisted' => ['unlisted', 'other', false],
    'owner, unlisted' => ['unlisted', 'owner', false],
]);

it('shows the number of likes in My builds', function () {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, 'public');

    foreach (User::factory()->count(2)->create() as $person) {
        $this->actingAs($person)->put(route('builds.like.update', $build));
    }

    $this->actingAs($owner)->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page->where('builds.0.likes_count', 2));
});

// --- when things go away ---

it('removes the likes of a build that is deleted for good', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $build));

    $build->forceDelete();

    expect(DB::table('likes')->count())->toBe(0);
});

it('takes the likes of a deleted account off the counters', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    $leaving = User::factory()->create();
    $staying = User::factory()->create();

    $this->actingAs($staying)->put(route('builds.like.update', $build));
    $this->actingAs($leaving)->put(route('builds.like.update', $build));

    $this->actingAs($leaving)->delete(route('profile.destroy'), ['password' => 'password']);

    expect($build->fresh()->likes_count)->toBe(1)->and(likeRows($build))->toBe(1);
});

it('does not carry the likes over to a copy', function () {
    $source = sharedBuild(User::factory()->create(), 'public', allowCopy: true);
    $this->actingAs(User::factory()->create())->put(route('builds.like.update', $source));
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));

    expect($me->builds()->firstOrFail()->likes_count)->toBe(0);
});

it('does not confirm that a private build exists through the way back after login', function () {
    $private = sharedBuild(User::factory()->create(), 'private');
    $missing = Build::factory()->make(['id' => '01aaaaaaaaaaaaaaaaaaaaaaaa']);

    $me = $this->actingAs(User::factory()->create());

    $me->get(route('builds.like.start', $private))->assertNotFound();
    $me->get(route('builds.like.start', $missing))->assertNotFound();
});
