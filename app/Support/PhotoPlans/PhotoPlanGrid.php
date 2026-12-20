<?php

namespace App\Support\PhotoPlans;

/**
 * Paints the boxes of a plan on a grid, the way the plan means it: later boxes overwrite earlier ones.
 */
final class PhotoPlanGrid
{
    /**
     * The cell number is the one the build validator uses: (y * depth + z) * width + x.
     *
     * Stops as soon as more than `$maxCells` different cells are filled and returns null. A box
     * that covers the whole grid is then refused after `$maxCells` steps, not after a hundred thousand.
     * Painting over a cell that is already filled never adds to the count, so the work stays small
     * however many boxes there are.
     *
     * @return array<int, int>|null the palette index of every filled cell, by cell number
     */
    public static function paint(PhotoPlan $plan, int $maxCells): ?array
    {
        $cells = [];
        $filled = 0;

        foreach ($plan->boxes as [$x, $y, $z, $w, $h, $d, $color]) {
            for ($cy = $y; $cy < $y + $h; $cy++) {
                for ($cz = $z; $cz < $z + $d; $cz++) {
                    $row = ($cy * $plan->depth + $cz) * $plan->width;

                    for ($cx = $x; $cx < $x + $w; $cx++) {
                        $cell = $row + $cx;

                        if (! isset($cells[$cell]) && ++$filled > $maxCells) {
                            return null;
                        }

                        $cells[$cell] = $color;
                    }
                }
            }
        }

        return $cells;
    }
}
