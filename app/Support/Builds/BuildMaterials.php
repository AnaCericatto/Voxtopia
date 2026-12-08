<?php

namespace App\Support\Builds;

use App\Models\Build;

/**
 * The materials list of a build: how many blocks use each piece.
 *
 * @phpstan-import-type BuildData from Build
 */
final class BuildMaterials
{
    /** Where a block keeps its palette index: [x, y, z, paletteIndex, rotation, step]. */
    private const PALETTE_INDEX = 3;

    /**
     * [pieceId => ['count' => n]], ready for `pieces()->sync()`. Unused palette entries are left out.
     *
     * @param  BuildData  $data
     * @return array<string, array{count: int}>
     */
    public static function of(array $data): array
    {
        $materials = [];

        foreach (array_count_values(array_column($data['blocks'], self::PALETTE_INDEX)) as $paletteIndex => $count) {
            $materials[$data['palette'][$paletteIndex]] = ['count' => $count];
        }

        return $materials;
    }
}
