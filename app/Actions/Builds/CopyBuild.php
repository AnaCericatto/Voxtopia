<?php

namespace App\Actions\Builds;

use App\Enums\BuildVisibility;
use App\Models\Build;
use App\Models\BuildStep;
use App\Models\User;
use App\Support\Builds\BuildLimits;
use App\Support\Builds\BuildMaterials;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class CopyBuild
{
    public function __construct(private readonly EnsureBuildLimit $ensureBuildLimit) {}

    /**
     * Makes a private copy of the build for the user: the same data, steps and materials, a
     * new id, and a link to the original. The copy is independent from then on. Whether the
     * user may copy is decided before, by BuildPolicy::copy.
     *
     * @throws ValidationException when the user already has the maximum number of builds
     */
    public function handle(Build $source, User $user): Build
    {
        return DB::transaction(function () use ($source, $user): Build {
            $this->ensureBuildLimit->handle($user);

            // A shared lock: a save of the original waits until the copy is made, so the data
            // and the steps come from the same version. Also fails (404) if it was just deleted.
            $source = Build::query()->whereKey($source->getKey())->sharedLock()->firstOrFail();
            $steps = $source->steps()->get();

            $copy = $user->builds()->make(['title' => $this->title($source->title)]);
            $copy->visibility = BuildVisibility::Private;
            $copy->allow_copy = false;
            $copy->forked_from_id = $source->id;
            $copy->game_id = $source->game_id;
            $copy->data = $source->data;
            $copy->block_count = $source->block_count;
            $copy->save();

            $copy->steps()->createMany($steps->map(fn (BuildStep $step): array => [
                'position' => $step->position,
                'title' => $step->title,
                'note' => $step->note,
            ])->all());

            $copy->pieces()->sync(BuildMaterials::of($copy->data));
            $copy->tags()->sync($source->tags()->pluck('tags.id')->all());

            return $copy;
        });
    }

    /** "Copy of <title>", cut to the length a title may have. */
    private function title(string $title): string
    {
        return Str::limit(__('builds.copy_title', ['title' => $title]), BuildLimits::fromConfig()->title, '');
    }
}
