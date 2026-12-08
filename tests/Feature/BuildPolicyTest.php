<?php

use App\Models\Build;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

it('lets the owner view, update and delete', function (string $ability) {
    $owner = User::factory()->create();
    $build = Build::factory()->for($owner, 'owner')->create();

    expect(Gate::forUser($owner)->allows($ability, $build))->toBeTrue();
})->with(['view', 'update', 'delete']);

it('answers 404 to another user', function (string $ability) {
    $build = Build::factory()->create();
    $other = User::factory()->create();

    $response = Gate::forUser($other)->inspect($ability, $build);

    expect($response->allowed())->toBeFalse()
        ->and($response->status())->toBe(404);
})->with(['view', 'update', 'delete']);

it('answers 404 to a guest', function (string $ability) {
    $build = Build::factory()->create();

    $response = Gate::inspect($ability, $build);

    expect($response->allowed())->toBeFalse()
        ->and($response->status())->toBe(404);
})->with(['view', 'update', 'delete']);

it('lets any signed-in user list and create builds', function () {
    $user = User::factory()->create();

    expect(Gate::forUser($user)->allows('viewAny', Build::class))->toBeTrue()
        ->and(Gate::forUser($user)->allows('create', Build::class))->toBeTrue();
});

it('shows unlisted and public builds to everyone, and a private one to its owner only', function (string $visibility, string $viewer, bool $allowed) {
    $owner = User::factory()->create();
    $build = Build::factory()->for($owner, 'owner')->create(['visibility' => $visibility]);

    $user = match ($viewer) {
        'owner' => $owner,
        'other' => User::factory()->create(),
        'guest' => null,
    };

    $response = $user === null ? Gate::inspect('view', $build) : Gate::forUser($user)->inspect('view', $build);

    expect($response->allowed())->toBe($allowed);

    if (! $allowed) {
        expect($response->status())->toBe(404);
    }
})->with([
    'private, owner' => ['private', 'owner', true],
    'private, other user' => ['private', 'other', false],
    'private, guest' => ['private', 'guest', false],
    'unlisted, owner' => ['unlisted', 'owner', true],
    'unlisted, other user' => ['unlisted', 'other', true],
    'unlisted, guest' => ['unlisted', 'guest', true],
    'public, owner' => ['public', 'owner', true],
    'public, other user' => ['public', 'other', true],
    'public, guest' => ['public', 'guest', true],
]);

it('keeps update, delete and share for the owner, also when the build is shared', function (string $ability, string $visibility) {
    $build = Build::factory()->create(['visibility' => $visibility]);
    $other = User::factory()->create();

    $asOther = Gate::forUser($other)->inspect($ability, $build);
    $asGuest = Gate::inspect($ability, $build);

    expect($asOther->allowed())->toBeFalse()
        ->and($asOther->status())->toBe(404)
        ->and($asGuest->allowed())->toBeFalse()
        ->and($asGuest->status())->toBe(404);
})->with([
    ['update', 'unlisted'], ['update', 'public'],
    ['delete', 'unlisted'], ['delete', 'public'],
    ['share', 'unlisted'], ['share', 'public'],
]);

it('lets the owner share', function () {
    $owner = User::factory()->create();
    $build = Build::factory()->for($owner, 'owner')->create();

    expect(Gate::forUser($owner)->allows('share', $build))->toBeTrue();
});

it('lets the owner copy, and others only a visible build that allows copies', function (string $visibility, bool $allowCopy, string $who, bool $allowed, ?int $status) {
    $owner = User::factory()->create();
    $build = Build::factory()->for($owner, 'owner')->create(['visibility' => $visibility, 'allow_copy' => $allowCopy]);

    $user = $who === 'owner' ? $owner : User::factory()->create();

    $response = Gate::forUser($user)->inspect('copy', $build);

    // `status` is only set by denyAsNotFound() (404). A plain deny has none and becomes a
    // 403 when rendered, which BuildCopyTest checks over HTTP.
    expect($response->allowed())->toBe($allowed)
        ->and($response->status())->toBe($status);
})->with([
    'owner, private, copies off' => ['private', false, 'owner', true, null],
    'owner, public, copies off' => ['public', false, 'owner', true, null],
    'other, public, copies on' => ['public', true, 'other', true, null],
    'other, unlisted, copies on' => ['unlisted', true, 'other', true, null],
    'other, public, copies off' => ['public', false, 'other', false, null],
    'other, private, copies on' => ['private', true, 'other', false, 404],
]);

it('lets others like a public build, and nobody like their own or one that is not public', function (string $visibility, string $who, bool $allowed, ?int $status) {
    $owner = User::factory()->create();
    $build = Build::factory()->for($owner, 'owner')->create(['visibility' => $visibility]);

    $user = $who === 'owner' ? $owner : User::factory()->create();

    $response = Gate::forUser($user)->inspect('like', $build);

    expect($response->allowed())->toBe($allowed)->and($response->status())->toBe($status);
})->with([
    'other, public' => ['public', 'other', true, null],
    'owner, public' => ['public', 'owner', false, null],
    'other, unlisted' => ['unlisted', 'other', false, 404],
    'other, private' => ['private', 'other', false, 404],
    'owner, private' => ['private', 'owner', false, 404],
]);

it('never lets a guest like', function () {
    expect(Gate::allows('like', Build::factory()->public()->create()))->toBeFalse();
});
