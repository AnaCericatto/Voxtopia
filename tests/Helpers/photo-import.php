<?php

use App\Actions\Ai\StartPhotoImport;
use App\Enums\PhotoImportRefusal;
use App\Enums\PhotoProblem;
use App\Models\PhotoImport;
use App\Models\User;
use App\Support\Ai\PhotoImportRefused;
use App\Support\Ai\PhotoInput;
use App\Support\Ai\PhotoReencoder;
use App\Support\Ai\PhotoStore;
use App\Support\Ai\UnusablePhoto;
use App\Support\PhotoPlans\PieceColorMatcher;
use Database\Seeders\OfficialPiecesSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Testing\TestResponse;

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

// --- photo upload ---

/**
 * The files waiting on the private photo disk, as names like `01j....jpg`.
 *
 * @return list<string>
 */
function storedPhotos(): array
{
    return array_values(PhotoStore::disk()->allFiles());
}

/** Signs in as the user and posts the photo, like the "Build from photo" screen will. */
function uploadPhoto(User $user, UploadedFile $photo): TestResponse
{
    return test()->actingAs($user)->post(route('photo-imports.store'), ['photo' => $photo]);
}

/**
 * An upload of a real file on disk. `UploadedFile::fake()->createWithContent()` reports the type from the
 * NAME of the file ("a.jpg" is "image/jpeg" whatever is inside), so it cannot show that the content is
 * checked. This one is read the way a real upload is: by looking inside.
 */
function realUpload(string $name, string $content): UploadedFile
{
    $path = (string) tempnam(sys_get_temp_dir(), 'vx');
    file_put_contents($path, $content);
    register_shutdown_function(fn () => @unlink($path));

    return new UploadedFile($path, $name, null, null, true);
}

function photoReencoder(int $maxEdge = 1024, int $minEdge = 64, int $maxPixels = 25_000_000): PhotoReencoder
{
    return new PhotoReencoder(maxEdge: $maxEdge, quality: 85, minEdge: $minEdge, maxPixels: $maxPixels);
}

/** What is wrong with the photo, or null when the re-encoder took it. */
function photoProblemOf(Closure $handle): ?PhotoProblem
{
    try {
        $handle();
    } catch (UnusablePhoto $unusable) {
        return $unusable->problem;
    }

    return null;
}

function jpegOf(GdImage $image, int $quality = 90): string
{
    ob_start();
    imagejpeg($image, null, $quality);

    return (string) ob_get_clean();
}

function pngOf(GdImage $image): string
{
    ob_start();
    imagepng($image);

    return (string) ob_get_clean();
}

function webpOf(GdImage $image): string
{
    ob_start();
    imagewebp($image, null, 80);

    return (string) ob_get_clean();
}

/** A picture of one color. */
function solidImage(int $width, int $height, int $red = 10, int $green = 120, int $blue = 200): GdImage
{
    $image = imagecreatetruecolor($width, $height);
    imagefill($image, 0, 0, (int) imagecolorallocate($image, $red, $green, $blue));

    return $image;
}

/**
 * A white JPEG with a red square in the top-left corner and a blue one in the top-right, so which
 * way up it ended can be read from the corners (see cornerColors).
 */
function markedJpeg(int $width = 160, int $height = 80): string
{
    $image = solidImage($width, $height, 255, 255, 255);
    imagefilledrectangle($image, 0, 0, 23, 23, (int) imagecolorallocate($image, 255, 0, 0));
    imagefilledrectangle($image, $width - 24, 0, $width - 1, 23, (int) imagecolorallocate($image, 0, 0, 255));

    return jpegOf($image);
}

/**
 * The same JPEG with an EXIF segment right after the start of the file. It holds the orientation (1 to 8)
 * and a text that stands for the place the photo was taken, so a test can look for it afterwards.
 */
function jpegWithExif(string $jpeg, int $orientation = 1, string $secret = 'GPS 48.137154 N 11.576124 E'): string
{
    // A tiny TIFF, big endian, with two tags in number order: ImageDescription (0x010E, text kept after
    // the list) and Orientation (0x0112).
    $text = $secret."\0";
    $textOffset = 8 + 2 + 2 * 12 + 4;
    $tiff = 'MM'."\x00\x2A".pack('N', 8)
        .pack('n', 2)
        .pack('nnN', 0x010E, 2, strlen($text)).pack('N', $textOffset)
        .pack('nnN', 0x0112, 3, 1).pack('n', $orientation)."\x00\x00"
        .pack('N', 0)
        .$text;
    $payload = "Exif\0\0".$tiff;

    return substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($payload) + 2).$payload.substr($jpeg, 2);
}

/**
 * What is near each corner of a picture: 'red', 'blue', 'white', or the rgb if it is none of them.
 * Together with markedJpeg it shows how a picture was turned.
 *
 * @return array{TL: string, TR: string, BL: string, BR: string}
 */
function cornerColors(string $bytes): array
{
    $image = imagecreatefromstring($bytes);

    if (! $image instanceof GdImage) {
        throw new RuntimeException('That is not a picture.');
    }

    $width = imagesx($image);
    $height = imagesy($image);
    $inset = 10;

    $name = function (int $x, int $y) use ($image): string {
        $rgb = imagecolorat($image, $x, $y);
        $red = ($rgb >> 16) & 255;
        $green = ($rgb >> 8) & 255;
        $blue = $rgb & 255;

        return match (true) {
            $red > 200 && $green < 80 && $blue < 80 => 'red',
            $blue > 200 && $red < 80 && $green < 80 => 'blue',
            $red > 200 && $green > 200 && $blue > 200 => 'white',
            default => "rgb({$red},{$green},{$blue})",
        };
    };

    return [
        'TL' => $name($inset, $inset),
        'TR' => $name($width - 1 - $inset, $inset),
        'BL' => $name($inset, $height - 1 - $inset),
        'BR' => $name($width - 1 - $inset, $height - 1 - $inset),
    ];
}
