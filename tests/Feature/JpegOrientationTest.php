<?php

use App\Support\Ai\JpegOrientation;

it('reads the orientation the camera wrote', function (int $orientation) {
    expect(JpegOrientation::of(jpegWithExif(markedJpeg(), $orientation)))->toBe($orientation);
})->with([1, 2, 3, 4, 5, 6, 7, 8]);

it('says 1 (as it is) when there is no EXIF data', function () {
    expect(JpegOrientation::of(markedJpeg()))->toBe(1);
});

it('says 1 when the number is not one EXIF defines', function (int $orientation) {
    expect(JpegOrientation::of(jpegWithExif(markedJpeg(), $orientation)))->toBe(1);
})->with([0, 9, 255, 65535]);

it('says 1 for bytes that are not a JPEG, or are cut short', function (string $bytes) {
    expect(JpegOrientation::of($bytes))->toBe(1);
})->with([
    'nothing' => [''],
    'one byte' => ["\xFF"],
    'only the start marker' => ["\xFF\xD8"],
    'a PNG' => ["\x89PNG\r\n\x1a\n"],
    'text' => ['<?php echo 1;'],
    'a segment that says it is longer than the file' => ["\xFF\xD8\xFF\xE1\xFF\xFFExif"],
    'a segment of length 0' => ["\xFF\xD8\xFF\xE1\x00\x00Exif\0\0"],
    'only padding' => ["\xFF\xD8".str_repeat("\xFF", 5000)],
]);

it('never fails and never says anything but 1 to 8, whatever the bytes', function () {
    mt_srand(7);

    for ($round = 0; $round < 500; $round++) {
        $bytes = jpegWithExif(markedJpeg(), mt_rand(1, 8));

        // Change a few of the first bytes (the EXIF part), and sometimes cut the file short.
        for ($change = 0, $changes = mt_rand(1, 12); $change < $changes; $change++) {
            $bytes[mt_rand(0, 120)] = chr(mt_rand(0, 255));
        }

        if ($round % 5 === 0) {
            $bytes = substr($bytes, 0, mt_rand(0, 160));
        }

        expect(JpegOrientation::of($bytes))->toBeGreaterThanOrEqual(1)->toBeLessThanOrEqual(8);
    }
});
