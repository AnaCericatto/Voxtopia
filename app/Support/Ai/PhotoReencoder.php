<?php

namespace App\Support\Ai;

use App\Enums\PhotoProblem;
use GdImage;
use RuntimeException;

/**
 * Turns whatever was uploaded into a new JPEG that is ours: decoded to pixels, shrunk so the longest
 * side is at most `$maxEdge`, turned the right way up, and written again.
 *
 * Nothing of the original file survives, on purpose:
 *  - EXIF (GPS position, camera, time), comments and any other metadata are gone, because only pixels
 *    are copied;
 *  - anything hidden after the picture (a script appended to a JPEG, say) is gone for the same reason;
 *  - transparency is flattened on white, so the AI never sees a "black" background that is really empty.
 *
 * The size in pixels is read from the header and checked before anything is decoded: a small file can
 * describe a picture that needs gigabytes. The photo is also shrunk before it is turned, so the biggest
 * copy in memory is the decoded original and nothing is ever rotated at full size.
 */
final class PhotoReencoder
{
    public function __construct(
        private readonly int $maxEdge,
        private readonly int $quality,
        private readonly int $minEdge,
        private readonly int $maxPixels,
    ) {}

    public static function fromConfig(): self
    {
        return new self(
            maxEdge: config()->integer('ai.photo.max_edge'),
            quality: config()->integer('ai.photo.jpeg_quality'),
            minEdge: config()->integer('ai.photo.min_edge'),
            maxPixels: config()->integer('ai.photo.max_pixels'),
        );
    }

    /**
     * @return string JPEG bytes
     *
     * @throws UnusablePhoto when the bytes are not a usable JPEG, PNG or WebP
     */
    public function handle(string $bytes): string
    {
        // `@` because a broken file makes GD print a warning, and the answer is already `false`.
        $info = @getimagesizefromstring($bytes);

        if ($info === false || ! in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
            throw new UnusablePhoto(PhotoProblem::Unreadable);
        }

        [$width, $height] = $info;

        if ($width < $this->minEdge || $height < $this->minEdge) {
            throw new UnusablePhoto(PhotoProblem::TooSmall);
        }

        if ($width * $height > $this->maxPixels) {
            throw new UnusablePhoto(PhotoProblem::TooManyPixels);
        }

        $decoded = @imagecreatefromstring($bytes);

        if ($decoded === false) {
            throw new UnusablePhoto(PhotoProblem::Unreadable);
        }

        $small = $this->shrunk($decoded);
        unset($decoded);

        $upright = $info[2] === IMAGETYPE_JPEG ? $this->upright($small, JpegOrientation::of($bytes)) : $small;

        return $this->encoded($upright);
    }

    /** At most `$maxEdge` on the longest side (never bigger than the original), on a white background. */
    private function shrunk(GdImage $image): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $scale = min(1.0, $this->maxEdge / max($width, $height));
        $newWidth = max(1, (int) round($width * $scale));
        $newHeight = max(1, (int) round($height * $scale));

        $canvas = imagecreatetruecolor($newWidth, $newHeight);
        $white = $canvas === false ? false : imagecolorallocate($canvas, 255, 255, 255);

        if ($canvas === false || $white === false) {
            throw new RuntimeException('The image could not be prepared.');
        }

        imagefilledrectangle($canvas, 0, 0, $newWidth - 1, $newHeight - 1, $white);
        imagecopyresampled($canvas, $image, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        return $canvas;
    }

    /** Applies the EXIF orientation (1 to 8): what the camera knew about how it was held. */
    private function upright(GdImage $image, int $orientation): GdImage
    {
        return match ($orientation) {
            2 => $this->flipped($image),
            3 => $this->rotated($image, 180),
            4 => $this->flipped($image, IMG_FLIP_VERTICAL),
            5 => $this->rotated($this->flipped($image), 90),
            6 => $this->rotated($image, -90),
            7 => $this->rotated($this->flipped($image), -90),
            8 => $this->rotated($image, 90),
            default => $image,
        };
    }

    private function flipped(GdImage $image, int $mode = IMG_FLIP_HORIZONTAL): GdImage
    {
        imageflip($image, $mode);

        return $image;
    }

    /** Counter-clockwise, in degrees: a negative angle turns it clockwise. */
    private function rotated(GdImage $image, int $degrees): GdImage
    {
        $white = imagecolorallocate($image, 255, 255, 255);
        $rotated = $white === false ? false : imagerotate($image, $degrees, $white);

        if ($rotated === false) {
            throw new RuntimeException('The image could not be turned.');
        }

        return $rotated;
    }

    private function encoded(GdImage $image): string
    {
        ob_start();
        imagejpeg($image, null, $this->quality);
        $bytes = ob_get_clean();

        if ($bytes === false || ! str_starts_with($bytes, "\xFF\xD8")) {
            throw new RuntimeException('The image could not be encoded.');
        }

        return $bytes;
    }
}
