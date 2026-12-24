<?php

use App\Enums\PhotoProblem;

// --- the picture that comes out ---

it('shrinks to the longest side it is given, keeping the shape', function (int $width, int $height, int $newWidth, int $newHeight) {
    // A limit of 100 instead of 1024, so the test needs small pictures and little memory.
    $out = photoReencoder(maxEdge: 100)->handle(jpegOf(solidImage($width, $height)));
    $info = getimagesizefromstring($out);

    expect($info)->not->toBeFalse()
        ->and($info[0])->toBe($newWidth)
        ->and($info[1])->toBe($newHeight)
        ->and($info['mime'])->toBe('image/jpeg');
})->with([
    'a wide photo' => [300, 200, 100, 67],
    'a tall photo' => [150, 300, 50, 100],
    'exactly the limit' => [100, 100, 100, 100],
    'smaller than that is not enlarged' => [80, 64, 80, 64],
]);

it('writes a JPEG, whatever came in', function (string $kind) {
    $image = solidImage(200, 100);
    $in = match ($kind) {
        'jpeg' => jpegOf($image),
        'png' => pngOf($image),
        'webp' => webpOf($image),
    };

    expect(getimagesizefromstring(photoReencoder()->handle($in))['mime'] ?? null)->toBe('image/jpeg');
})->with(['jpeg', 'png', 'webp']);

it('puts a transparent picture on white, not on black', function () {
    $image = imagecreatetruecolor(100, 100);
    imagealphablending($image, false);
    imagesavealpha($image, true);
    imagefill($image, 0, 0, (int) imagecolorallocatealpha($image, 0, 0, 0, 127));

    $out = photoReencoder()->handle(pngOf($image));

    expect(cornerColors($out))->toBe(['TL' => 'white', 'TR' => 'white', 'BL' => 'white', 'BR' => 'white']);
});

// --- the way up (EXIF orientation, which is thrown away with the rest of the EXIF) ---

it('turns the picture the right way up, as the camera said', function (int $orientation, string $red, string $blue, int $width, int $height) {
    $out = photoReencoder()->handle(jpegWithExif(markedJpeg(160, 80), $orientation));
    $corners = cornerColors($out);
    $info = getimagesizefromstring($out);

    expect($corners[$red])->toBe('red')
        ->and($corners[$blue])->toBe('blue')
        ->and([$info[0], $info[1]])->toBe([$width, $height]);
})->with([
    '1: as it is' => [1, 'TL', 'TR', 160, 80],
    '2: mirrored' => [2, 'TR', 'TL', 160, 80],
    '3: upside down' => [3, 'BR', 'BL', 160, 80],
    '4: mirrored upside down' => [4, 'BL', 'BR', 160, 80],
    '5: transposed' => [5, 'TL', 'BL', 80, 160],
    '6: phone on its side, right' => [6, 'TR', 'BR', 80, 160],
    '7: transposed the other way' => [7, 'BR', 'TR', 80, 160],
    '8: phone on its side, left' => [8, 'BL', 'TL', 80, 160],
]);

// --- what must not survive ---

it('removes the EXIF data, location included', function () {
    $in = jpegWithExif(markedJpeg(), 6, 'LOCATION-CANARY 48.137154 11.576124');

    expect($in)->toContain('LOCATION-CANARY');

    $out = photoReencoder()->handle($in);

    // Neither the text nor the EXIF segment itself is in what was written.
    expect($out)->not->toContain('LOCATION-CANARY')->not->toContain('Exif');
});

it('removes a comment hidden in the file', function () {
    $jpeg = markedJpeg();
    $comment = 'HIDDEN-COMMENT';
    $in = substr($jpeg, 0, 2)."\xFF\xFE".pack('n', 2 + strlen($comment)).$comment.substr($jpeg, 2);

    expect($in)->toContain($comment)
        ->and(photoReencoder()->handle($in))->not->toContain($comment);
});

it('removes code added after the picture', function () {
    $in = markedJpeg()."\n<?php system(\$_GET['c']); ?>";

    expect($in)->toContain('<?php')
        ->and(photoReencoder()->handle($in))->not->toContain('<?php')->not->toContain('system');
});

// --- what it refuses ---

it('refuses what is not a JPEG, PNG or WebP picture', function (string $bytes) {
    expect(photoProblemOf(fn () => photoReencoder()->handle($bytes)))->toBe(PhotoProblem::Unreadable);
})->with([
    'nothing' => [''],
    'PHP code' => ['<?php system($_GET["c"]); ?>'],
    'an SVG with a script' => ['<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><script>alert(1)</script></svg>'],
    'a GIF' => [base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')],
    'a PDF' => ["%PDF-1.4\n1 0 obj\n<< >>\nendobj\n"],
    'random bytes' => [str_repeat("\x13\x37\xC0\xDE", 1000)],
]);

it('refuses a picture that is too small on either side', function (int $width, int $height) {
    expect(photoProblemOf(fn () => photoReencoder()->handle(jpegOf(solidImage($width, $height)))))->toBe(PhotoProblem::TooSmall);
})->with([
    'tiny' => [32, 32],
    'one side too short' => [200, 40],
    'the other side too short' => [40, 200],
]);

it('refuses a picture with too many pixels before decoding it, and takes one exactly at the limit', function () {
    $photo = jpegOf(solidImage(200, 100)); // 20,000 pixels

    expect(photoProblemOf(fn () => photoReencoder(maxPixels: 19_999)->handle($photo)))->toBe(PhotoProblem::TooManyPixels)
        ->and(photoProblemOf(fn () => photoReencoder(maxPixels: 20_000)->handle($photo)))->toBeNull();
});

it('does not believe a header that claims a gigantic picture', function () {
    // A small PNG whose header (width and height, bytes 16 to 23) says 60000 x 60000.
    $png = pngOf(solidImage(100, 100));
    $lie = substr($png, 0, 16).pack('N', 60000).pack('N', 60000).substr($png, 24);

    expect(photoProblemOf(fn () => photoReencoder()->handle($lie)))->toBe(PhotoProblem::TooManyPixels);
});

it('gives a picture or a clean refusal for a file cut in half, never a crash', function () {
    $jpeg = jpegOf(solidImage(400, 300));
    $cut = substr($jpeg, 0, intdiv(strlen($jpeg), 2));

    $result = null;
    $problem = photoProblemOf(function () use ($cut, &$result): void {
        $result = photoReencoder()->handle($cut);
    });

    expect($problem === null ? getimagesizefromstring((string) $result)['mime'] ?? null : $problem)
        ->toBeIn(['image/jpeg', PhotoProblem::Unreadable]);
});
