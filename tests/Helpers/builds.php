<?php

use App\Actions\Builds\SaveBuild;
use App\Models\Build;
use App\Models\Piece;
use App\Models\User;
use App\Rules\ValidBuildData;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| Builds: valid build data, save and share payloads, builds with owners, snapshots, tags.
|--------------------------------------------------------------------------
*/

/** The id of a piece that never exists in the database. */
const PIECE_A = '01aaaaaaaaaaaaaaaaaaaaaaaa';

/**
 * Valid build data for a grid with the given blocks. The grid is as big as the biggest
 * build the limits allow.
 *
 * @param  list<mixed>  $blocks
 * @param  list<string>  $palette
 * @return array<string, mixed>
 */
function buildData(array $blocks = [], int $w = 64, int $h = 32, int $d = 64, array $palette = [PIECE_A]): array
{
    return [
        'version' => 1,
        'size' => ['w' => $w, 'h' => $h, 'd' => $d],
        'palette' => $palette,
        'blocks' => $blocks,
    ];
}

/**
 * The payload that creates a build.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function newBuildPayload(array $overrides = []): array
{
    return array_merge(['title' => 'Hut', 'size' => ['w' => 16, 'h' => 8, 'd' => 16]], $overrides);
}

/**
 * A valid save payload that uses the given piece (3 blocks in 2 steps).
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function savePayload(Piece $piece, array $overrides = []): array
{
    return array_merge([
        'version' => 1,
        'title' => 'My house',
        'steps' => [
            ['title' => 'Walls', 'note' => 'Start with the walls'],
            ['title' => 'Roof', 'note' => null],
        ],
        'data' => buildData(
            [[0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0], [2, 0, 0, 0, 1, 1]],
            w: 16,
            h: 8,
            d: 16,
            palette: [$piece->id],
        ),
    ], $overrides);
}

/**
 * Runs the ValidBuildData rule on its own, without a request.
 *
 * @param  array<mixed>  $data
 */
function runRule(User $user, array $data, int $steps = 1): Illuminate\Validation\Validator
{
    return Validator::make(['data' => $data], ['data' => ['required', 'array', new ValidBuildData($user, $steps)]]);
}

/**
 * Everything stored about a build that a save can change: the row (title, data, version, block
 * count, visibility, saved time), its steps, and its materials with their counts. Take one before a
 * request and one after, to prove that a refused request changed nothing at all.
 *
 * @return array<string, mixed>
 */
function buildSnapshot(Build $build): array
{
    $row = Build::query()->whereKey($build->getKey())->firstOrFail();

    return [
        'title' => $row->title,
        'data' => $row->data,
        'version' => $row->version,
        'block_count' => $row->block_count,
        'visibility' => $row->visibility->value,
        'updated_at' => $row->updated_at?->format('Y-m-d H:i:s.u'),
        'steps' => $row->steps()->get()->map(fn ($step) => [$step->position, $step->title, $step->note])->all(),
        'materials' => $row->pieces()->orderBy('pieces.id')->get()->map(fn ($piece) => [$piece->id, $piece->pivot->count])->all(),
    ];
}

/** A build of this user that was saved through the real action. */
function savedBuild(User $user, ?Piece $piece = null): Build
{
    $piece ??= Piece::factory()->official()->create();
    $payload = savePayload($piece);

    $build = Build::factory()->for($user, 'owner')->create();
    app(SaveBuild::class)->handle($build, $payload['title'], $payload['data'], $payload['steps'], 1);

    return $build->fresh();
}

/** A saved build (with blocks) of this user, shared as the given visibility. */
function sharedBuild(User $owner, string $visibility = 'public', bool $allowCopy = false): Build
{
    $build = savedBuild($owner);
    $build->forceFill(['visibility' => $visibility, 'allow_copy' => $allowCopy])->save();

    return $build->fresh();
}

/**
 * The payload of the Share dialog.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function sharingPayload(array $overrides = []): array
{
    return array_merge(['visibility' => 'unlisted', 'allow_copy' => false], $overrides);
}

/**
 * A user, an official piece and an empty build of that user.
 *
 * @return array{User, Piece, Build}
 */
function userWithEmptyBuild(): array
{
    $user = User::factory()->create();

    return [$user, Piece::factory()->official()->create(), Build::factory()->for($user, 'owner')->create()];
}

/**
 * A user, an official piece and a build of that user that was saved with it.
 *
 * @return array{User, Piece, Build}
 */
function userWithSavedBuild(): array
{
    $user = User::factory()->create();
    $piece = Piece::factory()->official()->create();

    return [$user, $piece, savedBuild($user, $piece)];
}

/**
 * A row for the builds table, to insert without going through the model.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function rawBuildRow(array $overrides = []): array
{
    return array_merge([
        'id' => (string) Str::ulid(),
        'user_id' => User::factory()->create()->id,
        'title' => 'Hut',
        'data' => '{}',
        'created_at' => now(),
        'updated_at' => now(),
    ], $overrides);
}

/**
 * The slugs of the tags of a build, in the order the pages show them (by name).
 *
 * @return list<string>
 */
function tagSlugs(Build $build): array
{
    /** @var list<string> */
    return $build->tags()->pluck('tags.slug')->all();
}
