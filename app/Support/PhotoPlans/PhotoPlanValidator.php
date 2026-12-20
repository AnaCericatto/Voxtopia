<?php

namespace App\Support\PhotoPlans;

use App\Enums\PhotoPlanError;
use App\Support\Builds\BuildLimits;

/**
 * Rules for a photo plan (format v1): `{version, size {w, h, d}, palette [#rrggbb], boxes [[x, y, z, w, h, d, color]]}`.
 * It is pure: no database, no request. A plan that breaks a rule is refused whole, never clipped.
 *
 * The grid and the number of blocks come from the build limits, because the plan becomes a build. The
 * Python service must behave the same: both run the vectors in tests/fixtures/photo-plan.json. As in the
 * build validator, a whole number written with a decimal point (`4.0`) is a float and is refused. That
 * rule is PHP-only: it is tested in PhotoPlanValidatorTest, not in the shared vectors.
 */
final class PhotoPlanValidator
{
    public const VERSION = 1;

    public const MAX_BOXES = 200;

    /** A color is "#" and six hex digits, in either case. */
    private const COLOR = '/^#[0-9a-fA-F]{6}\z/';

    public function __construct(private readonly BuildLimits $limits) {}

    public static function fromConfig(): self
    {
        return new self(BuildLimits::fromConfig());
    }

    /**
     * @return list<PhotoPlanViolation> empty when the plan is valid
     */
    public function validate(mixed $plan): array
    {
        if (! is_array($plan)) {
            return [new PhotoPlanViolation(PhotoPlanError::PlanInvalid)];
        }

        // Problems with the frame stop the check: the boxes cannot be read without it.
        if (($plan['version'] ?? null) !== self::VERSION) {
            return [new PhotoPlanViolation(PhotoPlanError::VersionUnsupported)];
        }

        $size = $this->readSize($plan['size'] ?? null);
        if ($size === null) {
            return [new PhotoPlanViolation(PhotoPlanError::SizeInvalid)];
        }

        $palette = $plan['palette'] ?? null;
        if (! $this->isValidPalette($palette)) {
            return [new PhotoPlanViolation(PhotoPlanError::PaletteInvalid)];
        }

        $boxes = $plan['boxes'] ?? null;
        if (! is_array($boxes) || ! array_is_list($boxes)) {
            return [new PhotoPlanViolation(PhotoPlanError::PlanInvalid)];
        }

        if ($boxes === []) {
            return [new PhotoPlanViolation(PhotoPlanError::NoBoxes)];
        }

        if (count($boxes) > self::MAX_BOXES) {
            return [new PhotoPlanViolation(PhotoPlanError::TooManyBoxes)];
        }

        $violations = $this->validateBoxes($boxes, $size, count($palette));

        if ($violations !== []) {
            return $violations;
        }

        // Every box is fine, but together they may fill more cells than a build may hold.
        return $this->fitsInBuild($size, $palette, $boxes)
            ? []
            : [new PhotoPlanViolation(PhotoPlanError::TooManyBlocks)];
    }

    /**
     * The plan as typed values.
     *
     * @throws InvalidPhotoPlan when the plan breaks a rule
     */
    public function parse(mixed $plan): PhotoPlan
    {
        $violations = $this->validate($plan);

        if ($violations !== []) {
            throw new InvalidPhotoPlan($violations);
        }

        // validate() has just proven this shape.
        /** @var array{size: array{w: int, h: int, d: int}, palette: list<string>, boxes: list<array{int, int, int, int, int, int, int}>} $checked */
        $checked = $plan;

        return new PhotoPlan(
            width: $checked['size']['w'],
            height: $checked['size']['h'],
            depth: $checked['size']['d'],
            palette: $checked['palette'],
            boxes: $checked['boxes'],
        );
    }

    /**
     * @param  list<mixed>  $boxes
     * @param  array{w: int, h: int, d: int}  $size
     * @return list<PhotoPlanViolation>
     */
    private function validateBoxes(array $boxes, array $size, int $paletteCount): array
    {
        $violations = [];

        foreach ($boxes as $index => $box) {
            if (! $this->isSevenIntegers($box) || $box[3] < 1 || $box[4] < 1 || $box[5] < 1) {
                $violations[] = new PhotoPlanViolation(PhotoPlanError::BoxMalformed, $index);
            } else {
                foreach ($this->brokenRules($box, $size, $paletteCount) as $error) {
                    $violations[] = new PhotoPlanViolation($error, $index);
                }
            }

            if (count($violations) >= $this->limits->maxErrors) {
                break;
            }
        }

        return array_slice($violations, 0, $this->limits->maxErrors);
    }

    /**
     * The rules one well-formed box breaks, in a fixed order.
     *
     * @param  array{int, int, int, int, int, int, int}  $box
     * @param  array{w: int, h: int, d: int}  $size
     * @return list<PhotoPlanError>
     */
    private function brokenRules(array $box, array $size, int $paletteCount): array
    {
        [$x, $y, $z, $w, $h, $d, $color] = $box;

        $broken = [];

        // Written as "x > size - w", not "x + w > size", so a huge number cannot overflow.
        if ($x < 0 || $y < 0 || $z < 0
            || $x > $size['w'] - $w || $y > $size['h'] - $h || $z > $size['d'] - $d) {
            $broken[] = PhotoPlanError::BoxOutOfBounds;
        }
        if ($color < 0 || $color >= $paletteCount) {
            $broken[] = PhotoPlanError::PaletteIndexOutOfRange;
        }

        return $broken;
    }

    /**
     * @param  array{w: int, h: int, d: int}  $size
     * @param  list<string>  $palette
     * @param  list<mixed>  $boxes  already checked by validateBoxes()
     */
    private function fitsInBuild(array $size, array $palette, array $boxes): bool
    {
        /** @var list<array{int, int, int, int, int, int, int}> $checked */
        $checked = $boxes;

        $plan = new PhotoPlan($size['w'], $size['h'], $size['d'], $palette, $checked);

        return PhotoPlanGrid::paint($plan, $this->limits->blocks) !== null;
    }

    /**
     * @return array{w: int, h: int, d: int}|null
     */
    private function readSize(mixed $size): ?array
    {
        if (! is_array($size)) {
            return null;
        }

        $w = $size['w'] ?? null;
        $h = $size['h'] ?? null;
        $d = $size['d'] ?? null;

        if (! is_int($w) || ! is_int($h) || ! is_int($d)) {
            return null;
        }

        if ($w < 1 || $w > $this->limits->width
            || $h < 1 || $h > $this->limits->height
            || $d < 1 || $d > $this->limits->depth) {
            return null;
        }

        return ['w' => $w, 'h' => $h, 'd' => $d];
    }

    /**
     * @phpstan-assert-if-true list<string> $palette
     */
    private function isValidPalette(mixed $palette): bool
    {
        if (! is_array($palette) || ! array_is_list($palette)
            || $palette === [] || count($palette) > $this->limits->palette) {
            return false;
        }

        foreach ($palette as $color) {
            if (! is_string($color) || preg_match(self::COLOR, $color) !== 1) {
                return false;
            }
        }

        return true;
    }

    /**
     * @phpstan-assert-if-true array{int, int, int, int, int, int, int} $box
     */
    private function isSevenIntegers(mixed $box): bool
    {
        if (! is_array($box) || ! array_is_list($box) || count($box) !== 7) {
            return false;
        }

        foreach ($box as $value) {
            if (! is_int($value)) {
                return false;
            }
        }

        return true;
    }
}
