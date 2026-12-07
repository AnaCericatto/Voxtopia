<?php

namespace App\Actions\Builds;

use App\Enums\BuildVisibility;
use App\Models\Build;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ChangeSharing
{
    /**
     * Sets who can see the build and whether others may copy it. A value that is null is
     * left as it is, so the owner can change one without sending the other.
     *
     * Sharing is not an edit: it does not touch the data or the version (so an editor that
     * is open somewhere else can still save), and it does not change `updated_at`.
     *
     * @throws ValidationException when an empty build would become unlisted or public
     */
    public function handle(Build $build, ?BuildVisibility $visibility, ?bool $allowCopy): Build
    {
        return DB::transaction(function () use ($build, $visibility, $allowCopy): Build {
            // Read under a lock, so a save that empties the build at the same moment cannot
            // slip an empty build past the check.
            $blocks = Build::query()->whereKey($build->getKey())->lockForUpdate()->value('block_count');

            $becomesShared = $visibility !== null && $visibility !== BuildVisibility::Private;

            if ($becomesShared && (! is_numeric($blocks) || (int) $blocks < 1)) {
                throw ValidationException::withMessages(['visibility' => __('builds.share_empty')]);
            }

            $build->visibility = $visibility ?? $build->visibility;
            $build->allow_copy = $allowCopy ?? $build->allow_copy;
            $build->timestamps = false;
            $build->save();

            return $build;
        });
    }
}
