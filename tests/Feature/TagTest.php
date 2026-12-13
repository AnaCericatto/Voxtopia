<?php

use App\Actions\Builds\ChangeTags;
use App\Models\Build;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

// --- the name of a tag ---

it('turns what a person types into a lowercase slug', function (string $typed, string $slug) {
    expect(Tag::slugFor($typed))->toBe($slug);
})->with([
    'capitals' => ['Castle', 'castle'],
    'spaces around and between' => ['  Pixel   Art ', 'pixel-art'],
    'an accent' => ['Café', 'cafe'],
    'an underscore' => ['rock_roll!', 'rock-roll'],
    'only symbols' => ['!!!', ''],
    'an emoji' => ['🙂', ''],
]);

it('shows a slug with spaces', function () {
    expect(Tag::nameFor('pixel-art'))->toBe('pixel art');
});

// --- the table ---

it('refuses a slug that is not lowercase words joined by hyphens', function (string $slug) {
    expect(databaseErrorOf(fn () => Tag::factory()->create(['slug' => $slug])))->toBe(DB_CHECK);
})->with([
    'capital letter' => 'Castle',
    'space' => 'pixel art',
    'underscore' => 'pixel_art',
    'two hyphens in a row' => 'pixel--art',
    'starts with a hyphen' => '-castle',
    'ends with a hyphen' => 'castle-',
    'empty' => '',
]);

it('accepts a slug of lowercase words joined by single hyphens', function (string $slug) {
    expect(databaseErrorOf(fn () => Tag::factory()->create(['slug' => $slug])))->toBeNull();
})->with(['one word' => 'castle', 'two words' => 'pixel-art', 'with digits' => '8-bit', 'only digits' => '2048']);

it('refuses two tags with the same slug', function () {
    Tag::factory()->create(['slug' => 'castle']);

    expect(databaseErrorOf(fn () => Tag::factory()->create(['slug' => 'castle'])))->toBe(DB_UNIQUE);
});

// --- setting the tags ---

it('sets the tags of a build, by name', function () {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->put(route('builds.tags.update', $build), ['tags' => ['Pixel Art', 'Castle']])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    expect(tagSlugs($build))->toBe(['castle', 'pixel-art'])
        ->and($build->tags()->pluck('tags.name')->all())->toBe(['castle', 'pixel art']);
});

it('treats the same tag typed in different ways as one', function () {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->put(route('builds.tags.update', $build), ['tags' => ['Castle', 'castle ', 'CASTLE']])
        ->assertSessionHasNoErrors();

    expect(tagSlugs($build))->toBe(['castle'])->and(Tag::count())->toBe(1);
});

it('replaces the tags that were there, and can remove them all', function () {
    [$user, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['castle', 'tower']);

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => ['tower', 'bridge']])->assertSessionHasNoErrors();

    expect(tagSlugs($build))->toBe(['bridge', 'tower']);

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => []])->assertSessionHasNoErrors();

    expect(tagSlugs($build))->toBe([]);
});

it('uses the tag that already exists, also when it came from another build', function () {
    [$user, , $build] = userWithSavedBuild();
    $other = savedBuild(User::factory()->create());
    app(ChangeTags::class)->handle($other, ['castle']);

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => ['Castle']])->assertSessionHasNoErrors();

    expect(Tag::count())->toBe(1)
        ->and(DB::table('build_tag')->count())->toBe(2);
});

it('allows the most tags a build may have', function () {
    [$user, , $build] = userWithSavedBuild();
    $tags = array_map(fn (int $number) => "tag-{$number}", range(1, Tag::MAX_PER_BUILD));

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => $tags])->assertSessionHasNoErrors();

    expect($build->tags()->count())->toBe(Tag::MAX_PER_BUILD);
});

it('is not an edit: the data, the version and the saved time stay as they were', function () {
    [$user, , $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    $this->travel(2)->hours();

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => ['castle']])->assertSessionHasNoErrors();

    expect(buildSnapshot($build))->toBe($before);
});

it('does not stop an editor that is open from saving', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $version = $build->version;

    $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => ['castle']])->assertSessionHasNoErrors();

    $this->actingAs($user)
        ->put(route('builds.update', $build), savePayload($piece, ['version' => $version]))
        ->assertSessionHasNoErrors();

    expect(tagSlugs($build))->toBe(['castle']);
});

it('does not change the tags through a save', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['castle']);

    $this->actingAs($user)
        ->put(route('builds.update', $build), savePayload($piece, ['version' => $build->version, 'tags' => ['hacked']]))
        ->assertSessionHasNoErrors();

    expect(tagSlugs($build))->toBe(['castle']);
});

// --- what is refused ---

it('refuses bad tags and changes nothing', function (array $payload, string $field) {
    [$user, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['keep']);
    $tagsBefore = Tag::count();

    $this->actingAs($user)
        ->put(route('builds.tags.update', $build), $payload)
        ->assertSessionHasErrors($field);

    expect(tagSlugs($build))->toBe(['keep'])->and(Tag::count())->toBe($tagsBefore);
})->with([
    'no tags field at all' => [[], 'tags'],
    'not a list' => [['tags' => 'castle'], 'tags'],
    'a tag with nothing left of it' => [['tags' => ['!!!']], 'tags.0'],
    'a tag of one letter' => [['tags' => ['a']], 'tags.0'],
    'a tag that is too long' => [['tags' => [str_repeat('a', Tag::MAX_LENGTH + 1)]], 'tags.0'],
    'a number' => [['tags' => [5]], 'tags.0'],
    'a list inside the list' => [['tags' => [['castle']]], 'tags.0'],
    'an empty value' => [['tags' => [null]], 'tags.0'],
    'one tag too many' => [['tags' => array_map(fn (int $number) => "tag-{$number}", range(1, Tag::MAX_PER_BUILD + 1))], 'tags'],
]);

it('sends a guest to the login page', function () {
    $build = Build::factory()->create();

    $this->put(route('builds.tags.update', $build), ['tags' => ['castle']])->assertRedirect(route('login'));
});

it('asks a person with an unverified email to verify it first', function () {
    $user = User::factory()->unverified()->create();
    $build = Build::factory()->for($user, 'owner')->create();

    $this->actingAs($user)
        ->put(route('builds.tags.update', $build), ['tags' => ['castle']])
        ->assertRedirect(route('verification.notice'));

    expect(tagSlugs($build))->toBe([]);
});

it('answers 404 to another user and changes nothing', function () {
    [, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['keep']);

    $this->actingAs(User::factory()->create())
        ->put(route('builds.tags.update', $build), ['tags' => ['hacked']])
        ->assertNotFound();

    expect(tagSlugs($build))->toBe(['keep'])->and(Tag::where('slug', 'hacked')->exists())->toBeFalse();
});

it('limits how often it can be changed', function () {
    [$user, , $build] = userWithSavedBuild();

    assertLimitedAfter(30, fn () => $this->actingAs($user)->put(route('builds.tags.update', $build), ['tags' => ['castle']]));
});

// --- copies ---

it('gives a copy the tags of the original, and then they are independent', function () {
    $source = sharedBuild(User::factory()->create(), 'public', allowCopy: true);
    app(ChangeTags::class)->handle($source, ['castle', 'tower']);
    $me = User::factory()->create();

    $this->actingAs($me)->post(route('builds.copy', $source));
    $copy = $me->builds()->firstOrFail();

    expect(tagSlugs($copy))->toBe(['castle', 'tower']);

    $this->actingAs($me)->put(route('builds.tags.update', $copy), ['tags' => ['mine']])->assertSessionHasNoErrors();

    expect(tagSlugs($copy))->toBe(['mine'])->and(tagSlugs($source))->toBe(['castle', 'tower']);
});

// --- what the pages know ---

it('gives "My builds" the tags of each build', function () {
    [$user, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['pixel-art', 'castle']);

    $this->actingAs($user)->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('builds.0.tags', 2)
            ->where('builds.0.tags.0.slug', 'castle')
            ->where('builds.0.tags.1.name', 'pixel art'));
});

it('gives My builds an empty list for a build without tags', function () {
    [$user] = userWithSavedBuild();

    $this->actingAs($user)->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page->where('builds.0.tags', []));
});

it('gives the editor the tags of the build, and the limits for them', function () {
    [$user, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['castle']);

    $this->actingAs($user)->get(route('builds.edit', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->has('tags', 1)
            ->where('tags.0.slug', 'castle')
            ->where('tagLimits', ['count' => Tag::MAX_PER_BUILD, 'min' => Tag::MIN_LENGTH, 'max' => Tag::MAX_LENGTH]));
});

it('shows the tags in the viewer, also to a guest', function () {
    $build = sharedBuild(User::factory()->create(), 'public');
    app(ChangeTags::class)->handle($build, ['castle']);

    $this->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->has('build.tags', 1)
            ->where('build.tags.0.name', 'castle'));
});

// --- when things go away ---

it('removes a tag that no build uses, once it is a day old', function () {
    $old = Tag::factory()->create(['created_at' => now()->subDays(2)]);
    $new = Tag::factory()->create();

    $this->artisan('model:prune', ['--model' => Tag::class])->assertSuccessful();

    expect(Tag::find($old->id))->toBeNull()->and(Tag::find($new->id))->not->toBeNull();
});

it('keeps an old tag that a build uses, also a build in the trash', function () {
    $user = User::factory()->create();
    $live = Build::factory()->for($user, 'owner')->create();
    $trashed = Build::factory()->for($user, 'owner')->create();
    $usedByLive = Tag::factory()->create(['created_at' => now()->subDays(2)]);
    $usedByTrashed = Tag::factory()->create(['created_at' => now()->subDays(2)]);
    $live->tags()->attach($usedByLive);
    $trashed->tags()->attach($usedByTrashed);
    $trashed->delete();

    $this->artisan('model:prune', ['--model' => Tag::class])->assertSuccessful();

    expect(Tag::find($usedByLive->id))->not->toBeNull()->and(Tag::find($usedByTrashed->id))->not->toBeNull();
});

it('forgets the tags of a build that is deleted for good, but keeps the tag', function () {
    [, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['castle']);

    $build->forceDelete();

    expect(DB::table('build_tag')->count())->toBe(0)->and(Tag::count())->toBe(1);
});

it('forgets the tags of the builds of a deleted account', function () {
    [$user, , $build] = userWithSavedBuild();
    app(ChangeTags::class)->handle($build, ['castle']);

    $user->delete();

    expect(DB::table('build_tag')->count())->toBe(0);
});
