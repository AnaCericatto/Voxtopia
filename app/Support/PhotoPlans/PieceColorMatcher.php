<?php

namespace App\Support\PhotoPlans;

use App\Enums\PieceKind;
use App\Models\Piece;
use InvalidArgumentException;

/**
 * Finds the official piece that looks most like a color of a photo plan.
 */
final class PieceColorMatcher
{
    private const COLOR = '/^#[0-9a-fA-F]{6}\z/';

    /** @var list<array{id: string, lab: array{float, float, float}}> */
    private array $candidates = [];

    /** @var array<string, string> a color we have already matched, by its lowercase hex */
    private array $cache = [];

    /**
     * @param  array<string, string>  $pieces  piece id => "#RRGGBB", in the order that breaks ties
     */
    public function __construct(array $pieces)
    {
        if ($pieces === []) {
            throw new InvalidArgumentException('There must be at least one piece to match with.');
        }

        foreach ($pieces as $id => $hex) {
            $this->candidates[] = ['id' => (string) $id, 'lab' => self::toLab($hex)];
        }
    }

    /**
     * The official pieces, ordered by name so a tie is always broken the same way.
     */
    public static function fromOfficialPieces(): self
    {
        /** @var array<string, string> $pieces */
        $pieces = Piece::query()
            ->where('is_official', true)
            ->where('kind', PieceKind::Cube)
            ->orderBy('name')
            ->orderBy('id')
            ->pluck('base_color', 'id')
            ->all();

        return new self($pieces);
    }

    /**
     * The id of the piece closest to the color.
     */
    public function match(string $hex): string
    {
        $key = strtolower($hex);

        if (isset($this->cache[$key])) {
            return $this->cache[$key];
        }

        $lab = self::toLab($hex);
        $bestId = $this->candidates[0]['id'];
        $bestDistance = INF;

        foreach ($this->candidates as $candidate) {
            $distance = self::distance($lab, $candidate['lab']);

            if ($distance < $bestDistance) {
                $bestDistance = $distance;
                $bestId = $candidate['id'];
            }
        }

        return $this->cache[$key] = $bestId;
    }

    /**
     * The piece for each color, same order and count: what `PhotoPlanExpander::expand()` wants as `$pieceIds`.
     *
     * @param  list<string>  $colors  "#rrggbb", like the palette of a valid photo plan
     * @return list<string>
     */
    public function matchAll(array $colors): array
    {
        return array_map(fn (string $color): string => $this->match($color), $colors);
    }

    /**
     * @param  array{float, float, float}  $a
     * @param  array{float, float, float}  $b
     */
    private static function distance(array $a, array $b): float
    {
        return sqrt(($a[0] - $b[0]) ** 2 + ($a[1] - $b[1]) ** 2 + ($a[2] - $b[2]) ** 2);
    }

    /**
     * sRGB to CIELAB (D65 white point).
     *
     * @return array{float, float, float}
     */
    private static function toLab(string $hex): array
    {
        if (preg_match(self::COLOR, $hex) !== 1) {
            throw new InvalidArgumentException("Not a color: {$hex}");
        }

        $linear = [];

        foreach ([1, 3, 5] as $start) {
            $c = (int) hexdec(substr($hex, $start, 2)) / 255;

            $linear[] = $c <= 0.04045 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;
        }

        [$r, $g, $b] = $linear;

        // Divided by the white point, so white is exactly (1, 1, 1).
        $x = ($r * 0.4124564 + $g * 0.3575761 + $b * 0.1804375) / 0.95047;
        $y = $r * 0.2126729 + $g * 0.7151522 + $b * 0.0721750;
        $z = ($r * 0.0193339 + $g * 0.1191920 + $b * 0.9503041) / 1.08883;

        $f = static fn (float $t): float => $t > 216 / 24389 ? $t ** (1 / 3) : (24389 / 27 * $t + 16) / 116;

        return [116 * $f($y) - 16, 500 * ($f($x) - $f($y)), 200 * ($f($y) - $f($z))];
    }
}
