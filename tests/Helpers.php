<?php

use App\Actions\Ai\StartPhotoImport;
use App\Actions\Builds\ChangeTags;
use App\Actions\Builds\SaveBuild;
use App\Enums\PhotoImportRefusal;
use App\Models\Build;
use App\Models\PhotoImport;
use App\Models\Piece;
use App\Models\User;
use App\Queries\BuildSearch;
use App\Rules\ValidBuildData;
use App\Support\Ai\PhotoImportRefused;
use App\Support\Ai\PhotoInput;
use App\Support\PhotoPlans\PieceColorMatcher;
use Database\Seeders\OfficialPiecesSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Routing\Route as LaravelRoute;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Fortify\Features;
use PragmaRX\Google2FA\Google2FA;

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

/**
 * A photo plan (docs/m2.5-ai-and-sign-in.md): a grid, colors and boxes `[x, y, z, w, h, d, color]`.
 *
 * @param  list<array<int>>  $boxes
 * @param  list<string>  $palette
 * @return array<string, mixed>
 */
function photoPlan(array $boxes, int $w = 8, int $h = 6, int $d = 8, array $palette = ['#c0392b', '#ecf0f1', '#7f8c8d']): array
{
    return [
        'version' => 1,
        'size' => ['w' => $w, 'h' => $h, 'd' => $d],
        'palette' => $palette,
        'boxes' => $boxes,
    ];
}

/**
 * The blocks of expanded build data as "x,y,z=paletteIndex", easy to read in a failure.
 *
 * @param  array{blocks: list<array<int>>}  $data
 * @return list<string>
 */
function expandedCells(array $data): array
{
    return array_map(
        fn (array $block): string => "{$block[0]},{$block[1]},{$block[2]}={$block[3]}",
        $data['blocks'],
    );
}

/**
 * Piece ids that look like real ones (26 lowercase characters), different from each other.
 *
 * @return list<string>
 */
function fakePieceIds(int $count): array
{
    return array_map(fn (int $i): string => '01'.str_pad(dechex($i), 24, '0', STR_PAD_LEFT), range(1, $count));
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

/**
 * A user with two-factor login on and a real secret, so a test can make a valid code. It has two
 * recovery codes, "recovery-code-1" and "recovery-code-2". Call useTwoFactorWithConfirmation() first.
 *
 * @return array{User, string} the user and the secret
 */
function twoFactorUser(): array
{
    $secret = app(Google2FA::class)->generateSecretKey();

    $user = User::factory()->withTwoFactor()->create([
        'two_factor_secret' => encrypt($secret),
        'two_factor_recovery_codes' => encrypt(json_encode(['recovery-code-1', 'recovery-code-2'])),
    ]);

    return [$user, $secret];
}

/** The password step of a login with two-factor on. It leaves the person at the challenge, signed out. */
function passwordStep(User $user): void
{
    test()->post(route('login'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('two-factor.login'));
}

/** The code an authenticator app shows right now. */
function twoFactorCode(string $secret): string
{
    return app(Google2FA::class)->getCurrentOtp($secret);
}

/** Six digits that are not valid now, nor in the windows before and after (so the test never flakes). */
function wrongTwoFactorCode(string $secret): string
{
    $engine = app(Google2FA::class);

    foreach (['000000', '111111', '222222', '333333'] as $candidate) {
        if (! $engine->verifyKey($secret, $candidate, 3)) {
            return $candidate;
        }
    }

    throw new RuntimeException('Every candidate code was valid.');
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
        'name' => 'Ana',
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

/**
 * A public build for the search tests, with these tags. Its owner is a new user unless one is given.
 *
 * @param  array<string, mixed>  $attributes
 * @param  list<string>  $tags  slugs
 */
function searchBuild(array $attributes = [], array $tags = [], ?User $owner = null): Build
{
    $build = Build::factory()->for($owner ?? User::factory()->create(), 'owner')->public()->create($attributes);

    if ($tags !== []) {
        app(ChangeTags::class)->handle($build, $tags);
    }

    return $build;
}

/**
 * The titles a search finds, in the order it finds them.
 *
 * @return list<string>
 */
function foundTitles(BuildSearch $search): array
{
    /** @var list<string> */
    return $search->query()->pluck('title')->all();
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
    'explore' => 'the search page: only public builds, filters read from the address and never trusted',
];

/**
 * Sends the same request again and again and checks that the limit is exactly where it should be:
 * the first $allowed requests are answered and the next one gets 429. Checking only "the next one
 * is refused" would also pass for a limit of 1 or 5 when the code says 30.
 *
 * @param  Closure(): TestResponse  $send
 */
function assertLimitedAfter(int $allowed, Closure $send): void
{
    foreach (range(1, $allowed) as $number) {
        expect($send()->status())->not->toBe(429, "request {$number} was limited, but {$allowed} are allowed");
    }

    expect($send()->status())->toBe(429, 'request '.($allowed + 1).' was not limited');
}

// PostgreSQL error codes (SQLSTATE).
const DB_UNIQUE = '23505';
const DB_FOREIGN_KEY = '23503';
const DB_CHECK = '23514';
const DB_TOO_LONG = '22001';

/**
 * The SQLSTATE code of the database error the action causes, or null when it causes none. Testing
 * for "some QueryException" would also pass for a typo in a column name; this says which rule refused it.
 */
function databaseErrorOf(Closure $action): ?string
{
    try {
        $action();
    } catch (QueryException $exception) {
        return (string) $exception->getCode();
    }

    return null;
}

/**
 * The headers CloudFront adds to a request, plus the Host of the server behind it.
 *
 * @param  array<string, string>  $extra
 * @return array<string, string>
 */
function viaCloudFront(string $viewer = '203.0.113.9:46532', array $extra = []): array
{
    return [
        'X-Origin-Verify' => 'a-long-secret',
        'CloudFront-Viewer-Address' => $viewer,
        'Host' => 'ec2-1-2-3-4.compute-1.amazonaws.com',
        ...$extra,
    ];
}

/**
 * A photo as the providers get it. The fake never looks inside, so the bytes can be any text.
 */
function fakePhoto(string $bytes = 'not really a photo'): PhotoInput
{
    return new PhotoInput($bytes, 'image/jpeg');
}

/** A running import of a new user, ready to reserve budget. */
function runningImport(): PhotoImport
{
    return PhotoImport::factory()->processing()->create();
}

/** Accepts a photo for the user, the way the upload will. */
function startFor(User $user): PhotoImport
{
    return (new StartPhotoImport)->handle($user, 'fake');
}

/** Why the action was refused by a limit, or null when it was not. */
function refusalOf(Closure $action): ?PhotoImportRefusal
{
    try {
        $action();
    } catch (PhotoImportRefused $e) {
        return $e->reason;
    }

    return null;
}

/** A matcher over the 32 official colors, using the color name as the piece id so a failure reads well. */
function matcherByName(): PieceColorMatcher
{
    return new PieceColorMatcher(OfficialPiecesSeeder::COLORS);
}

/** What one call reserves with the numbers of aiTestLimits(): 100,000 tokens read and 100,000 written at 1 micro-dollar each. */
const AI_WORST_CASE = 200_000;

/**
 * Prices and limits that make the money easy to count: one call reserves AI_WORST_CASE (200,000
 * micro-dollars), the month holds `$budget` (room for two calls by default), and a user has 3 photos.
 */
function aiTestLimits(int $budget = 500_000): void
{
    config([
        'ai.prices.input_micro_usd_per_million' => 1_000_000,
        'ai.prices.output_micro_usd_per_million' => 1_000_000,
        'ai.limits.max_input_tokens' => 100_000,
        'ai.limits.max_output_tokens' => 100_000,
        'ai.budget.monthly_micro_usd' => $budget,
        'ai.quota.photos_per_month' => 3,
    ]);
}
