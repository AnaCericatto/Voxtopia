<?php

namespace App\Support\Ai;

/**
 * Reads the one thing worth keeping from a JPEG's EXIF data before it is thrown away: which way up
 * the camera held the photo (EXIF tag 0x0112). Re-encoding drops all EXIF, so without this a photo
 * taken with the phone on its side would reach the AI lying down.
 *
 * It reads only that one tag and only inside the bytes it was given, and it does not use the `exif`
 * extension: the file comes from a stranger, and a few lines that can only read a number are a smaller
 * thing to trust than a library that parses every tag.
 *
 * The answer is 1 to 8, as EXIF defines them (1 = as it is). Anything missing, broken or odd is 1.
 */
final class JpegOrientation
{
    public static function of(string $jpeg): int
    {
        $length = strlen($jpeg);

        if ($length < 4 || ! str_starts_with($jpeg, "\xFF\xD8")) {
            return 1;
        }

        $position = 2;

        // A JPEG is a list of segments: 0xFF, a marker byte, and a length that counts itself.
        while ($position + 4 <= $length) {
            if ($jpeg[$position] !== "\xFF") {
                return 1;
            }

            $marker = ord($jpeg[$position + 1]);

            if ($marker === 0xFF) {
                $position++; // padding

                continue;
            }

            // The picture data starts at SOS and the file ends at EOI: the EXIF is always before.
            if ($marker === 0xDA || $marker === 0xD9) {
                return 1;
            }

            // These markers have no length (TEM, RSTn, SOI).
            if ($marker === 0x01 || ($marker >= 0xD0 && $marker <= 0xD8)) {
                $position += 2;

                continue;
            }

            $size = self::unpacked('n', $jpeg, $position + 2) ?? 0;

            if ($size < 2 || $position + 2 + $size > $length) {
                return 1;
            }

            if ($marker === 0xE1 && substr($jpeg, $position + 4, 6) === "Exif\0\0") {
                return self::fromTiff(substr($jpeg, $position + 10, $size - 8));
            }

            $position += 2 + $size;
        }

        return 1;
    }

    /** The EXIF data is a small TIFF file: a byte order, then a list of tags. */
    private static function fromTiff(string $tiff): int
    {
        $length = strlen($tiff);

        if ($length < 8) {
            return 1;
        }

        $little = match (substr($tiff, 0, 2)) {
            'II' => true,
            'MM' => false,
            default => null,
        };

        if ($little === null || self::short($tiff, 2, $little) !== 42) {
            return 1;
        }

        $directory = self::long($tiff, 4, $little);

        if ($directory === null || $directory + 2 > $length) {
            return 1;
        }

        $count = self::short($tiff, $directory, $little) ?? 0;

        // Each entry is 12 bytes: tag, type, count, value. A real file has a few dozen at most.
        for ($index = 0; $index < min($count, 256); $index++) {
            $entry = $directory + 2 + 12 * $index;

            if ($entry + 12 > $length) {
                return 1;
            }

            if (self::short($tiff, $entry, $little) !== 0x0112) {
                continue;
            }

            // Type 3 is SHORT, and there is exactly one value. A short sits in the first two bytes of the value field.
            $type = self::short($tiff, $entry + 2, $little);
            $values = self::long($tiff, $entry + 4, $little);
            $orientation = self::short($tiff, $entry + 8, $little);

            return $type === 3 && $values === 1 && $orientation !== null && $orientation >= 1 && $orientation <= 8
                ? $orientation
                : 1;
        }

        return 1;
    }

    private static function short(string $data, int $offset, bool $little): ?int
    {
        return self::unpacked($little ? 'v' : 'n', $data, $offset);
    }

    private static function long(string $data, int $offset, bool $little): ?int
    {
        return self::unpacked($little ? 'V' : 'N', $data, $offset);
    }

    /**
     * One whole number read from `$data` at `$offset`, or null when it would reach past the end.
     * Formats: n and v are 16 bits (big and little endian), N and V are 32 bits.
     */
    private static function unpacked(string $format, string $data, int $offset): ?int
    {
        $bytes = in_array($format, ['n', 'v'], true) ? 2 : 4;

        if ($offset < 0 || $offset + $bytes > strlen($data)) {
            return null;
        }

        $values = unpack($format, $data, $offset);

        return is_array($values) && is_int($values[1] ?? null) ? $values[1] : null;
    }
}
