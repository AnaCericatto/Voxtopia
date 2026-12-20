<?php

namespace App\Support\PhotoPlans;

use App\Enums\PhotoPlanError;
use App\Support\Builds\BuildDataValidator;
use App\Support\Builds\BuildLimits;
use InvalidArgumentException;
use UnexpectedValueException;

/**
 * Turns a photo plan into build data (format v1, docs/build-format.md): one block for every filled cell,
 * all in step 0 and not rotated. The plan is checked first, and the result is checked again by the build
 * validator, which stays the final judge of what may be saved.
 *
 * The plan has colors, a build has pieces. Which piece stands for which color is decided elsewhere (the
 * color matching), and given here as `$pieceIds`.
 */
final class PhotoPlanExpander
{
    public function __construct(
        private readonly PhotoPlanValidator $plans,
        private readonly BuildDataValidator $builds,
        private readonly BuildLimits $limits,
        private readonly int $dataVersion,
    ) {}

    public static function fromConfig(): self
    {
        return new self(
            PhotoPlanValidator::fromConfig(),
            BuildDataValidator::fromConfig(),
            BuildLimits::fromConfig(),
            config()->integer('builds.data_version'),
        );
    }

    /**
     * @param  list<string>  $pieceIds  the piece for each color of the plan palette, same order and count.
     *                                  Two colors may give the same piece: they become one palette entry.
     * @return array{version: int, size: array{w: int, h: int, d: int}, palette: list<string>, blocks: list<array{int, int, int, int, int, int}>}
     *
     * @throws InvalidPhotoPlan when the plan breaks a rule
     */
    public function expand(mixed $plan, array $pieceIds): array
    {
        $parsed = $this->plans->parse($plan);

        if (count($pieceIds) !== count($parsed->palette)) {
            throw new InvalidArgumentException('There must be one piece for each color of the plan.');
        }

        $cells = PhotoPlanGrid::paint($parsed, $this->limits->blocks)
            ?? throw new InvalidPhotoPlan([new PhotoPlanViolation(PhotoPlanError::TooManyBlocks)]);

        // Left to right, then back to front, then bottom to top: the same plan always gives the same blocks.
        ksort($cells);

        [$palette, $paletteIndexOf] = $this->buildPalette($cells, $pieceIds);

        $blocks = [];

        foreach ($cells as $cell => $color) {
            $blocks[] = [
                $cell % $parsed->width,
                intdiv($cell, $parsed->width * $parsed->depth),
                intdiv($cell, $parsed->width) % $parsed->depth,
                $paletteIndexOf[$color],
                0,
                0,
            ];
        }

        $data = [
            'version' => $this->dataVersion,
            'size' => ['w' => $parsed->width, 'h' => $parsed->height, 'd' => $parsed->depth],
            'palette' => $palette,
            'blocks' => $blocks,
        ];

        // A plan that passed our own checks and still makes a bad build is a bug here, not a bad plan.
        $problems = $this->builds->validate($data, 1);

        if ($problems !== []) {
            throw new UnexpectedValueException('The expanded plan is not a valid build: '.$problems[0]->code->value);
        }

        return $data;
    }

    /**
     * Only the pieces the blocks really use, in the order of the plan palette. A color that a later box
     * painted over completely has no blocks and is left out, like any build palette ("saved palettes only
     * keep pieces that at least one block uses").
     *
     * @param  array<int, int>  $cells
     * @param  list<string>  $pieceIds
     * @return array{list<string>, array<int, int>} the palette, and the palette index of each plan color
     */
    private function buildPalette(array $cells, array $pieceIds): array
    {
        $usedColors = array_unique(array_values($cells));
        sort($usedColors);

        $palette = [];
        $indexOfPiece = [];
        $paletteIndexOf = [];

        foreach ($usedColors as $color) {
            $piece = $pieceIds[$color];

            if (! isset($indexOfPiece[$piece])) {
                $indexOfPiece[$piece] = count($palette);
                $palette[] = $piece;
            }

            $paletteIndexOf[$color] = $indexOfPiece[$piece];
        }

        return [$palette, $paletteIndexOf];
    }
}
