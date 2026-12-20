<?php

namespace App\Support\PhotoPlans;

/**
 * A photo plan that has passed PhotoPlanValidator, as typed values. Make one with `PhotoPlanValidator::parse()`.
 */
final readonly class PhotoPlan
{
    /**
     * @param  list<string>  $palette  colors as "#rrggbb"
     * @param  list<array{int, int, int, int, int, int, int}>  $boxes  [x, y, z, w, h, d, paletteIndex]
     */
    public function __construct(
        public int $width,
        public int $height,
        public int $depth,
        public array $palette,
        public array $boxes,
    ) {}
}
