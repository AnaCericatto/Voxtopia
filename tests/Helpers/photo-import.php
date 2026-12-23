<?php

use App\Actions\Ai\StartPhotoImport;
use App\Enums\PhotoImportRefusal;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\PhotoImportRefused;
use App\Support\Ai\PhotoInput;
use App\Support\PhotoPlans\PieceColorMatcher;
use Database\Seeders\OfficialPiecesSeeder;

/*
|--------------------------------------------------------------------------
| Photo to build (M2.5): photo plans, the fake provider, photo imports and the AI limits.
|--------------------------------------------------------------------------
*/

// --- plans and colors ---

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

/** A matcher over the 32 official colors, using the color name as the piece id so a failure reads well. */
function matcherByName(): PieceColorMatcher
{
    return new PieceColorMatcher(OfficialPiecesSeeder::COLORS);
}

// --- providers, imports and limits ---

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
