<?php

namespace App\Actions\Builds;

use App\Models\Build;

final class ChangeGame
{
    /**
     * Sets the game of the build, or null for "general / any game". Whether the game exists
     * and whether the person owns the build are decided before, by the request.
     *
     * Like sharing, this is not an edit: it does not touch the data, the version or `updated_at`,
     * so an editor that is open somewhere else can still save.
     */
    public function handle(Build $build, ?string $gameId): Build
    {
        $build->game_id = $gameId;
        $build->timestamps = false;
        $build->save();

        return $build;
    }
}
