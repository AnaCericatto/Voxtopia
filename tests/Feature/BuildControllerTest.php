<?php

use App\Models\Build;
use App\Models\Piece;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// --- guests ---

it('sends guests to the login page', function () {
    $this->get(route('builds.index'))->assertRedirect(route('login'));
});

it('allows authenticated users to access builds', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('builds.index'))
        ->assertOk();
});

// --- index ---

it('lists only my builds, newest first, without their data', function () {
    $user = User::factory()->create();
    Build::factory()->for($user, 'owner')->create(['title' => 'Older', 'created_at' => now()->subDay()]);
    Build::factory()->for($user, 'owner')->create(['title' => 'Newer']);
    Build::factory()->create(['title' => 'Not mine']);

    $this->actingAs($user)->get(route('builds.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/index', false)
            ->has('builds', 2)
            ->where('builds.0.title', 'Newer')
            ->where('builds.1.title', 'Older')
            ->missing('builds.0.data')
            ->where('limits.blocks', config('builds.limits.blocks')));
});

// --- store ---

it('creates an empty private build with one step and opens the editor', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('builds.store'), newBuildPayload(['size' => ['w' => 16, 'h' => 8, 'd' => 12]]))
        ->assertRedirect();

    $build = $user->builds()->firstOrFail();

    expect($build->title)->toBe('Hut')
        ->and($build->visibility->value)->toBe('private')
        ->and($build->block_count)->toBe(0)
        ->and($build->data)->toEqual([
            'version' => 1,
            'size' => ['w' => 16, 'h' => 8, 'd' => 12],
            'palette' => [],
            'blocks' => [],
        ])
        ->and($build->steps)->toHaveCount(1)
        ->and($build->steps->first()->title)->toBe('Step 1');

    $this->actingAs($user)->get(route('builds.edit', $build))->assertOk();
});

it('refuses a new build with a bad title or size', function (string $case) {
    $user = User::factory()->create();
    $limits = config('builds.limits');

    [$payload, $field] = match ($case) {
        'no title' => [['title' => null], 'title'],
        'title too long' => [['title' => str_repeat('a', $limits['title'] + 1)], 'title'],
        'no size' => [['size' => null], 'size'],
        'too wide' => [['size' => ['w' => $limits['width'] + 1, 'h' => 8, 'd' => 16]], 'size.w'],
        'too high' => [['size' => ['w' => 16, 'h' => $limits['height'] + 1, 'd' => 16]], 'size.h'],
        'zero depth' => [['size' => ['w' => 16, 'h' => 8, 'd' => 0]], 'size.d'],
    };

    $this->actingAs($user)->post(route('builds.store'), newBuildPayload($payload))->assertSessionHasErrors($field);

    expect(Build::count())->toBe(0);
})->with(['no title', 'title too long', 'no size', 'too wide', 'too high', 'zero depth']);

it('stops at the limit of builds per user', function () {
    config(['builds.limits.builds_per_user' => 2]);
    $user = User::factory()->create();
    Build::factory()->for($user, 'owner')->count(2)->create();

    $this->actingAs($user)
        ->post(route('builds.store'), newBuildPayload(['title' => 'One too many']))
        ->assertSessionHasErrors('limit');

    expect($user->builds()->count())->toBe(2);
});

it('does not count deleted builds towards the limit', function () {
    config(['builds.limits.builds_per_user' => 2]);
    $user = User::factory()->create();
    Build::factory()->for($user, 'owner')->create();
    Build::factory()->for($user, 'owner')->create()->delete();

    $this->actingAs($user)
        ->post(route('builds.store'), newBuildPayload(['title' => 'Fits']))
        ->assertSessionHasNoErrors();

    expect($user->builds()->count())->toBe(2);
});

// --- show and edit ---

it('shows another user\'s unlisted or public build, but not a private one', function (string $visibility, int $status) {
    $build = Build::factory()->create(['visibility' => $visibility]);

    $this->actingAs(User::factory()->create())->get(route('builds.show', $build))->assertStatus($status);
})->with([['unlisted', 200], ['public', 200], ['private', 404]]);

it('never opens the editor of someone else\'s shared build', function () {
    $build = Build::factory()->public()->create();

    $this->actingAs(User::factory()->create())->get(route('builds.edit', $build))->assertNotFound();
});

it('shows my build with its palette and materials', function () {
    $user = User::factory()->create();
    $build = savedBuild($user);

    $this->actingAs($user)->get(route('builds.show', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/show', false)
            ->where('build.title', 'My house')
            ->where('build.block_count', 3)
            ->has('build.steps', 2)
            ->where('build.steps.0.title', 'Walls')
            ->has('palette', 1)
            ->has('materials', 1)
            ->where('materials.0.count', 3)
            ->where('limits.steps', config('builds.limits.steps')));
});

it('gives the editor the official pieces and the limits', function () {
    $user = User::factory()->create();
    $build = savedBuild($user);
    Piece::factory()->official()->count(2)->create();

    $this->actingAs($user)->get(route('builds.edit', $build))
        ->assertInertia(fn (Assert $page) => $page
            ->component('builds/edit', false)
            ->has('officialPieces', 3)
            ->where('limits.width', config('builds.limits.width'))
            ->where('build.data.size.w', 16));
});

it('answers 404 to a build that was deleted', function () {
    $user = User::factory()->create();
    $build = savedBuild($user);
    $build->delete();

    $this->actingAs($user)->get(route('builds.show', $build))->assertNotFound();
});

// --- other users ---

it('answers 404 to other users', function (string $action) {
    $build = savedBuild(User::factory()->create());
    $other = User::factory()->create();
    $payload = savePayload(Piece::factory()->official()->create());

    $response = match ($action) {
        'show' => $this->actingAs($other)->get(route('builds.show', $build)),
        'edit' => $this->actingAs($other)->get(route('builds.edit', $build)),
        'update' => $this->actingAs($other)->put(route('builds.update', $build), $payload),
        'destroy' => $this->actingAs($other)->delete(route('builds.destroy', $build)),
    };

    $response->assertNotFound();
    expect($build->fresh()->title)->toBe('My house')
        ->and(Build::find($build->id))->not->toBeNull();
})->with(['show', 'edit', 'update', 'destroy']);

// --- update ---

it('saves the title, data, block count, steps and materials', function () {
    [$user, $piece, $build] = userWithEmptyBuild();

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece))
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $build->refresh();

    expect($build->title)->toBe('My house')
        ->and($build->block_count)->toBe(3)
        ->and($build->data['palette'])->toBe([$piece->id])
        ->and($build->data['blocks'])->toHaveCount(3)
        ->and($build->steps->pluck('title')->all())->toBe(['Walls', 'Roof'])
        ->and($build->steps->pluck('position')->all())->toBe([0, 1])
        ->and($build->pieces)->toHaveCount(1)
        ->and($build->pieces->first()->pivot->count)->toBe(3);
});

it('replaces the steps and the materials when saved again', function () {
    [$user, $piece, $build] = userWithSavedBuild();

    $empty = savePayload($piece, [
        'steps' => [['title' => 'Only step', 'note' => null]],
        'data' => buildData(w: 16, h: 8, d: 16, palette: [$piece->id]),
        'version' => $build->version,
    ]);

    $this->actingAs($user)->put(route('builds.update', $build), $empty)->assertSessionHasNoErrors();

    $build->refresh();

    expect($build->block_count)->toBe(0)
        ->and($build->steps)->toHaveCount(1)
        ->and($build->pieces)->toHaveCount(0);
});

it('keeps an unused palette entry out of the materials', function () {
    $user = User::factory()->create();
    [$used, $unused] = Piece::factory()->official()->count(2)->create()->all();
    $build = Build::factory()->for($user, 'owner')->create();

    $payload = savePayload($used);
    $payload['data']['palette'] = [$used->id, $unused->id];

    $this->actingAs($user)->put(route('builds.update', $build), $payload)->assertSessionHasNoErrors();

    $build->refresh();

    expect($build->data['palette'])->toBe([$used->id, $unused->id])
        ->and($build->pieces->pluck('id')->all())->toBe([$used->id]);
});

it('ignores a block count sent by the client', function () {
    [$user, $piece, $build] = userWithEmptyBuild();

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece) + ['block_count' => 5])
        ->assertSessionHasNoErrors();

    expect($build->fresh()->block_count)->toBe(3);
});

it('stores only the known keys of the data', function () {
    [$user, $piece, $build] = userWithEmptyBuild();

    $payload = savePayload($piece);
    $payload['data']['extra'] = str_repeat('x', 1000);
    $payload['data']['size']['depth'] = 99;

    $this->actingAs($user)->put(route('builds.update', $build), $payload)->assertSessionHasNoErrors();

    $data = $build->fresh()->data;

    expect(array_keys($data))->toEqualCanonicalizing(['version', 'size', 'palette', 'blocks'])
        ->and(array_keys($data['size']))->toEqualCanonicalizing(['w', 'h', 'd']);
});

it('refuses invalid data and saves nothing', function (string $case) {
    [$user, $piece, $build] = userWithSavedBuild();

    $foreign = Piece::factory()->create(); // private piece of another user

    $payload = savePayload($piece, ['title' => 'Changed', 'version' => $build->version]);
    $before = buildSnapshot($build);

    match ($case) {
        'block outside the grid' => $payload['data']['blocks'][] = [99, 0, 0, 0, 0, 0],
        'block in a step that does not exist' => $payload['data']['blocks'][] = [3, 0, 0, 0, 0, 7],
        'two blocks in one cell' => $payload['data']['blocks'][] = [0, 0, 0, 0, 0, 0],
        'piece of another user' => $payload['data']['palette'] = [$foreign->id],
        'unknown piece' => $payload['data']['palette'] = ['01zzzzzzzzzzzzzzzzzzzzzzzz'],
    };

    $this->actingAs($user)->put(route('builds.update', $build), $payload)->assertSessionHasErrors('data');

    expect(buildSnapshot($build))->toBe($before);
})->with([
    'block outside the grid',
    'block in a step that does not exist',
    'two blocks in one cell',
    'piece of another user',
    'unknown piece',
]);

it('refuses a whole number written with a decimal point (1.0) and saves nothing', function (string $written, string $replacement) {
    [$user, $piece, $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    // json_encode writes 16, not 16.0, so the text is edited by hand, like a hand-made request would be.
    // PHP reads 16.0 as a float, and the format only allows integers (docs/build-format.md).
    $json = (string) json_encode(savePayload($piece, ['version' => $build->version]));
    $edited = str_replace($written, $replacement, $json, $count);

    expect($count)->toBe(1);

    $this->actingAs($user)
        ->call('PUT', route('builds.update', $build), server: ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'], content: $edited)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('data');

    expect(buildSnapshot($build))->toBe($before);
})->with([
    'the data version' => ['"version":1,"size"', '"version":1.0,"size"'],
    'a size' => ['"w":16', '"w":16.0'],
    'a block value' => ['[0,0,0,0,0,0]', '[0.0,0,0,0,0,0]'],
]);

it('refuses bad titles and steps', function (string $case) {
    [$user, $piece, $build] = userWithSavedBuild();
    $limits = config('builds.limits');

    [$field, $value] = match ($case) {
        'no title' => ['title', ''],
        'title too long' => ['title', str_repeat('a', $limits['title'] + 1)],
        'no steps' => ['steps', []],
        'too many steps' => ['steps', array_fill(0, $limits['steps'] + 1, ['title' => 'Step', 'note' => null])],
        'step without a title' => ['steps.0.title', ''],
        'step title too long' => ['steps.0.title', str_repeat('a', $limits['step_title'] + 1)],
        'step note too long' => ['steps.0.note', str_repeat('a', $limits['step_note'] + 1)],
    };

    $payload = savePayload($piece, ['version' => $build->version]);
    data_set($payload, $field, $value);
    $before = buildSnapshot($build);

    $this->actingAs($user)->put(route('builds.update', $build), $payload)->assertSessionHasErrors($field);

    expect(buildSnapshot($build))->toBe($before);
})->with([
    'no title',
    'title too long',
    'no steps',
    'too many steps',
    'step without a title',
    'step title too long',
    'step note too long',
]);

// --- destroy ---

it('deletes my build softly and goes back to the list', function () {
    $user = User::factory()->create();
    $build = savedBuild($user);

    $this->actingAs($user)->delete(route('builds.destroy', $build))
        ->assertRedirect(route('builds.index'));

    $this->assertSoftDeleted($build);
});

// --- stale builds ---
it('raises the version of the build by one with every save', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $first = $build->version;

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $first]))
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $first + 1]))
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    expect($build->fresh()?->version)->toBe($first + 2);
});

it('refuses a save from an editor that started from an older version, and changes nothing', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $old = $build->version;

    // The build is saved from a second tab first...
    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $old, 'title' => 'From tab two']))
        ->assertSessionHasNoErrors();
    $before = buildSnapshot($build);

    // ...and the first tab, which still thinks it is at the old version, must not overwrite it.
    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $old, 'title' => 'From tab one']))
        ->assertSessionHasErrors('version');

    expect(buildSnapshot($build))->toBe($before)
        ->and($build->fresh()?->title)->toBe('From tab two');
});

it('refuses a save from a version that is ahead of the build', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $build->version + 5]))
        ->assertSessionHasErrors('version');

    expect(buildSnapshot($build))->toBe($before);
});

it('refuses a save without a usable version', function (mixed $version) {
    [$user, $piece, $build] = userWithSavedBuild();
    $before = buildSnapshot($build);

    $this->actingAs($user)->put(route('builds.update', $build), savePayload($piece, ['version' => $version]))
        ->assertSessionHasErrors('version');

    expect(buildSnapshot($build))->toBe($before);
})->with(['nothing' => null, 'zero' => 0, 'text' => 'abc', 'a decimal' => 1.5]);
