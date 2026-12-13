<?php

use App\Enums\BuildVisibility;
use App\Models\Build;
use App\Models\User;

// --- who may change it ---

it('sends guests to the login page', function () {
    $build = Build::factory()->create();

    $this->patch(route('builds.sharing.update', $build), sharingPayload())->assertRedirect(route('login'));
});

it('answers 404 to another user and changes nothing', function () {
    [, , $build] = userWithSavedBuild();

    $this->actingAs(User::factory()->create())
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => 'public']))
        ->assertNotFound();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Private);
});

// --- changing it ---

it('lets the owner choose who can see the build', function (string $visibility) {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => $visibility]))
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility->value)->toBe($visibility);
})->with(['private', 'unlisted', 'public']);

it('stores whether copies are allowed', function (bool $allowed) {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['allow_copy' => $allowed]))
        ->assertSessionHasNoErrors();

    expect($build->fresh()->allow_copy)->toBe($allowed);
})->with([true, false]);

it('changes only what is sent', function () {
    [$user, , $build] = userWithSavedBuild();
    $build->forceFill(['visibility' => BuildVisibility::Public, 'allow_copy' => true])->save();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), ['allow_copy' => false])
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Public)
        ->and($build->fresh()->allow_copy)->toBeFalse();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), ['visibility' => 'unlisted'])
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Unlisted)
        ->and($build->fresh()->allow_copy)->toBeFalse();
});

it('shares without a choice about copies: nobody can copy it', function () {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), ['visibility' => 'public'])
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Public)
        ->and($build->fresh()->allow_copy)->toBeFalse();
});

it('lets the copies choice change on an empty build', function () {
    [$user, , $build] = userWithEmptyBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), ['allow_copy' => true])
        ->assertSessionHasNoErrors();

    expect($build->fresh()->allow_copy)->toBeTrue();
});

it('is not an edit: the data, the version and the edit time stay as they were', function () {
    [$user, , $build] = userWithSavedBuild();
    $before = $build->fresh();

    $this->travel(2)->hours();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => 'public', 'allow_copy' => true]))
        ->assertSessionHasNoErrors();

    $after = $build->fresh();

    expect($after->data)->toEqual($before->data)
        ->and($after->version)->toBe($before->version)
        ->and($after->block_count)->toBe($before->block_count)
        ->and($after->updated_at?->equalTo($before->updated_at))->toBeTrue();
});

it('does not stop an editor that is open from saving', function () {
    [$user, $piece, $build] = userWithSavedBuild();
    $version = $build->version;

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => 'public']))
        ->assertSessionHasNoErrors();

    $this->actingAs($user)
        ->put(route('builds.update', $build), savePayload($piece, ['version' => $version]))
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Public);
});

// --- empty builds ---

it('refuses to share an empty build', function (string $visibility) {
    [$user, , $build] = userWithEmptyBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => $visibility]))
        ->assertSessionHasErrors('visibility');

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Private);
})->with(['unlisted', 'public']);

it('lets an empty build stay private', function () {
    [$user, , $build] = userWithEmptyBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['visibility' => 'private', 'allow_copy' => true]))
        ->assertSessionHasNoErrors();

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Private)
        ->and($build->fresh()->allow_copy)->toBeTrue();
});

it('refuses to save an empty build while it is shared', function (string $visibility) {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, $visibility);
    $piece = $build->pieces()->firstOrFail();

    $empty = savePayload($piece, [
        'version' => $build->version,
        'data' => buildData([], w: 16, h: 8, d: 16, palette: [$piece->id]),
    ]);

    $this->actingAs($owner)
        ->put(route('builds.update', $build), $empty)
        ->assertSessionHasErrors('data');

    expect($build->fresh()->block_count)->toBe(3);
})->with(['unlisted', 'public']);

it('lets a private build be saved empty', function () {
    $owner = User::factory()->create();
    $build = sharedBuild($owner, 'private');
    $piece = $build->pieces()->firstOrFail();

    $empty = savePayload($piece, [
        'version' => $build->version,
        'data' => buildData([], w: 16, h: 8, d: 16, palette: [$piece->id]),
    ]);

    $this->actingAs($owner)
        ->put(route('builds.update', $build), $empty)
        ->assertSessionHasNoErrors();

    expect($build->fresh()->block_count)->toBe(0);
});

// --- bad values ---

it('refuses a bad payload', function (array $payload, string $field) {
    [$user, , $build] = userWithSavedBuild();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), $payload)
        ->assertSessionHasErrors($field);

    expect($build->fresh()->visibility)->toBe(BuildVisibility::Private);
})->with([
    'unknown visibility' => [['visibility' => 'secret', 'allow_copy' => false], 'visibility'],
    'nothing sent' => [[], 'visibility'],
    'only empty values' => [['visibility' => null, 'allow_copy' => null], 'visibility'],
    'allow_copy is not a boolean' => [['visibility' => 'public', 'allow_copy' => 'maybe'], 'allow_copy'],
]);

it('ignores any other field', function () {
    [$user, , $build] = userWithSavedBuild();
    $other = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('builds.sharing.update', $build), sharingPayload(['user_id' => $other->id, 'block_count' => 99, 'title' => 'Hacked']))
        ->assertSessionHasNoErrors();

    $fresh = $build->fresh();

    expect($fresh->user_id)->toBe($user->id)
        ->and($fresh->block_count)->toBe(3)
        ->and($fresh->title)->toBe('My house');
});

it('limits how often it can be changed', function () {
    [$user, , $build] = userWithSavedBuild();

    assertLimitedAfter(20, fn () => $this->actingAs($user)->patch(route('builds.sharing.update', $build), sharingPayload()));
});
