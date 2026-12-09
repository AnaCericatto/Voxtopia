<?php

namespace App\Actions\Builds;

use App\Models\Build;

final class DeleteBuild
{
    /**
     * Deletes the build. It only hides at first (soft delete) and is removed for good after
     * `builds.trash_days` days, by the scheduled `model:prune`. Whether the user may delete
     * is decided before, by BuildPolicy::delete.
     */
    public function handle(Build $build): void
    {
        $build->delete();
    }
}
