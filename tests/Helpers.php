<?php

use App\Actions\Builds\SaveBuild;
use App\Models\Build;
use App\Models\Piece;
use App\Models\User;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Laravel\Fortify\Features;

/*
|--------------------------------------------------------------------------
| Shared test helpers
|--------------------------------------------------------------------------
|
| Loaded once from Pest.php. A helper that lives inside a test file is global too, and
| two files that define the same name would stop the whole run with "cannot redeclare".
| Keeping every helper here makes that impossible.
|
*/

/** The id of a piece that never exists in the database. */
const PIECE_A = '01aaaaaaaaaaaaaaaaaaaaaaaa';

// --- builds ---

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

// --- account ---

/**
 * The fields of the profile form.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function profilePayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Test User',
        'username' => 'testuser',
        'email' => 'test@example.com',
    ], $overrides);
}

/**
 * The fields of the registration form.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function registrationPayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Test User',
        'username' => 'testuser',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ], $overrides);
}

/**
 * A signed link to verify the email of the user. The overrides replace the id or the hash.
 *
 * @param  array<string, mixed>  $overrides
 */
function verificationUrl(User $user, array $overrides = []): string
{
    return URL::temporarySignedRoute(
        'verification.verify',
        now()->addMinutes(60),
        array_merge(['id' => $user->id, 'hash' => sha1($user->email)], $overrides),
    );
}

/** Two factor login with a confirmation step, the way the app uses it. */
function useTwoFactorWithConfirmation(): void
{
    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);
}
