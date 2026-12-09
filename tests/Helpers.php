<?php

use App\Actions\Builds\SaveBuild;
use App\Models\Build;
use App\Models\Piece;
use App\Models\User;
use App\Rules\ValidBuildData;
use Illuminate\Routing\Route as LaravelRoute;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Validator;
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

/**
 * Runs the ValidBuildData rule on its own, without a request.
 *
 * @param  array<mixed>  $data
 */
function runRule(User $user, array $data, int $steps = 1): Illuminate\Validation\Validator
{
    return Validator::make(['data' => $data], ['data' => ['required', 'array', new ValidBuildData($user, $steps)]]);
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
 * The profile form as this user would save it without touching the email, so the password
 * is not asked. Use `profilePayload` when the test is about changing the email.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function profilePayloadFor(User $user, array $overrides = []): array
{
    return profilePayload(array_merge(['email' => $user->email], $overrides));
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

// --- likes, profiles, photos ---

/** How many rows `likes` has for the build. */
function likeRows(Build $build): int
{
    return DB::table('likes')->where('build_id', $build->id)->count();
}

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

/** Three public builds: oldest and most liked, middle, and newest and least liked. */
function threeBuilds(User $user): void
{
    profileBuild($user, 'public', ['title' => 'Oldest', 'likes_count' => 9, 'created_at' => now()->subDays(3)]);
    profileBuild($user, 'public', ['title' => 'Middle', 'likes_count' => 5, 'created_at' => now()->subDays(2)]);
    profileBuild($user, 'public', ['title' => 'Newest', 'likes_count' => 1, 'created_at' => now()->subDay()]);
}

/** The stored files, as paths on the fake disk. */
function storedAvatars(): array
{
    return Storage::disk('public')->allFiles('avatars');
}

// --- routes ---

/**
 * The routes of our own controllers (not the ones the login package adds). Looking at every
 * route is the point: a route added later with no login or no rate limit makes this fail,
 * so it cannot go out by mistake.
 *
 * @return list<LaravelRoute>
 */
function ourRoutes(): array
{
    return array_values(array_filter(
        Route::getRoutes()->getRoutes(),
        fn (LaravelRoute $route) => str_starts_with($route->getActionName(), 'App\\Http\\Controllers\\'),
    ));
}

/** @return list<string> */
function middlewareOf(LaravelRoute $route): array
{
    return array_map('strval', $route->gatherMiddleware());
}

function hasThrottle(LaravelRoute $route): bool
{
    return array_filter(middlewareOf($route), fn (string $name) => str_starts_with($name, 'throttle:')) !== [];
}

/** The pages that anyone can open without logging in, and why that is fine. */
const OPEN_TO_GUESTS = [
    'builds.show' => 'the viewer: BuildPolicy::view answers 404 for private builds',
    'users.show' => 'public profiles: only public builds and no email',
];
