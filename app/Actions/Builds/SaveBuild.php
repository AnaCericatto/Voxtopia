<?php

namespace App\Actions\Builds;

use App\Enums\BuildVisibility;
use App\Models\Build;
use App\Support\Builds\BuildMaterials;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-import-type BuildData from Build
 */
final class SaveBuild
{
    /**
     * Saves the whole build in one transaction: title, data, block count, steps and the
     * derived materials list. The data must already be validated (ValidBuildData).
     *
     * @param  BuildData  $data
     * @param  array<array{title: string, note?: string|null}>  $steps  any array: Laravel's `array` rule does not require a list
     * @param  int  $expectedVersion  the version the editor started from; a different one means the build was saved somewhere else since
     *
     * @throws ValidationException when the build has a newer version than the editor knows, or when a shared build would be saved with
     *                             no blocks (like sharing, it needs at least one)
     */
    public function handle(Build $build, string $title, array $data, array $steps, int $expectedVersion): Build
    {
        $clean = $this->cleanData($data);
        $steps = array_values($steps);

        return DB::transaction(function () use ($build, $title, $clean, $steps, $expectedVersion): Build {
            ['version' => $current, 'visibility' => $visibility] = $this->lockedState($build);

            if ($current !== $expectedVersion) {
                throw ValidationException::withMessages(['version' => __('builds.conflict')]);
            }

            // Sharing an empty build is refused (ChangeSharing), so emptying a shared one is too.
            // Both read the row under a lock, so neither can slip past the other.
            if ($clean['blocks'] === [] && $visibility !== BuildVisibility::Private) {
                throw ValidationException::withMessages(['data' => __('builds.save_empty_shared')]);
            }

            $build->fill(['title' => $title]);
            $build->data = $clean;
            $build->block_count = count($clean['blocks']); // derived here, never taken from the client
            $build->version = $current + 1;
            $build->updated_at = now(); // "last saved" changes even when only the steps changed
            $build->save();

            $this->replaceSteps($build, $steps);

            $build->pieces()->sync(BuildMaterials::of($clean));

            return $build;
        });
    }

    /**
     * The stored version and visibility of the build. The row is locked until the transaction
     * ends, so two saves at the same time cannot both pass the check, and a change of sharing
     * waits for this save. Version 0 when the row is gone: no editor ever starts from version 0,
     * so that counts as a conflict.
     *
     * @return array{version: int, visibility: BuildVisibility|null}
     */
    private function lockedState(Build $build): array
    {
        $row = Build::query()->whereKey($build->getKey())->lockForUpdate()->first(['id', 'version', 'visibility']);

        return ['version' => $row === null ? 0 : $row->version, 'visibility' => $row?->visibility];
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
}
