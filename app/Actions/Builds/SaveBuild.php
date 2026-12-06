<?php

namespace App\Actions\Builds;

use App\Models\Build;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-import-type BuildData from Build
 */
final class SaveBuild
{
    /** Where a block keeps its palette index: [x, y, z, paletteIndex, rotation, step]. */
    private const PALETTE_INDEX = 3;

    /**
     * Saves the whole build in one transaction: title, data, block count, steps and the
     * derived materials list. The data must already be validated (ValidBuildData).
     *
     * @param  BuildData  $data
     * @param  array<array{title: string, note?: string|null}>  $steps  any array: Laravel's `array` rule does not require a list
     * @param  int  $expectedVersion  the version the editor started from; a different one means the build was saved somewhere else since
     *
     * @throws ValidationException when the build has a newer version than the editor knows
     */
    public function handle(Build $build, string $title, array $data, array $steps, int $expectedVersion): Build
    {
        $clean = $this->cleanData($data);
        $steps = array_values($steps);

        return DB::transaction(function () use ($build, $title, $clean, $steps, $expectedVersion): Build {
            $current = $this->lockedVersion($build);

            if ($current !== $expectedVersion) {
                throw ValidationException::withMessages(['version' => __('builds.conflict')]);
            }

            $build->fill(['title' => $title]);
            $build->data = $clean;
            $build->block_count = count($clean['blocks']); // derived here, never taken from the client
            $build->version = $current + 1;
            $build->updated_at = now(); // "last saved" changes even when only the steps changed
            $build->save();

            $this->replaceSteps($build, $steps);

            $build->pieces()->sync($this->materials($clean));

            return $build;
        });
    }

    /**
     * The stored version of the build. The row is locked until the transaction ends, so
     * two saves at the same time cannot both pass the check. 0 when the row is gone: no
     * editor ever starts from version 0, so that counts as a conflict.
     */
    private function lockedVersion(Build $build): int
    {
        $version = Build::query()->whereKey($build->getKey())->lockForUpdate()->value('version');

        return is_numeric($version) ? (int) $version : 0;
    }

    /**
     * Only the known keys are stored, so nobody can keep extra JSON in the column.
     * palette and blocks are already lists: ValidBuildData rejects anything else.
     *
     * @param  BuildData  $data
     * @return BuildData
     */
    private function cleanData(array $data): array
    {
        return [
            'version' => $data['version'],
            'size' => ['w' => $data['size']['w'], 'h' => $data['size']['h'], 'd' => $data['size']['d']],
            'palette' => $data['palette'],
            'blocks' => $data['blocks'],
        ];
    }

    /**
     * Replaces all the steps of the build, in the order given.
     *
     * @param  list<array{title: string, note?: string|null}>  $steps
     */
    private function replaceSteps(Build $build, array $steps): void
    {
        $build->steps()->delete();
        $build->steps()->createMany(array_map(
            fn (array $step, int $position): array => [
                'position' => $position,
                'title' => $step['title'],
                'note' => $step['note'] ?? null,
            ],
            $steps,
            array_keys($steps),
        ));
    }

    /**
     * How many blocks use each piece: [pieceId => ['count' => n]]. Unused palette entries are left out.
     *
     * @param  BuildData  $clean
     * @return array<string, array{count: int}>
     */
    private function materials(array $clean): array
    {
        $materials = [];

        foreach (array_count_values(array_column($clean['blocks'], self::PALETTE_INDEX)) as $paletteIndex => $count) {
            $materials[$clean['palette'][$paletteIndex]] = ['count' => $count];
        }

        return $materials;
    }
}
