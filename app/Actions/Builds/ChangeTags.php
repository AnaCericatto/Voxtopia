<?php

namespace App\Actions\Builds;

use App\Models\Build;
use App\Models\Tag;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class ChangeTags
{
    /**
     * Sets the tags of the build to exactly these. Tags that do not exist yet are made. Whether the
     * person owns the build, and whether the slugs are valid and few enough, is decided before, by
     * the request.
     *
     * Like sharing and the game, this is not an edit: it does not touch the data, the version or
     * `updated_at`, so an editor that is open somewhere else can still save.
     *
     * @param  list<string>  $slugs  slugs, as Tag::slugFor makes them, without repeats
     */
    public function handle(Build $build, array $slugs): Build
    {
        DB::transaction(function () use ($build, $slugs): void {
            $now = now();

            // "Insert, and skip the ones that exist" in one statement: two people adding "castle" at the
            // same moment cannot make it fail or make it twice.
            DB::table('tags')->insertOrIgnore(array_map(fn (string $slug): array => [
                'id' => (string) Str::ulid(),
                'name' => Tag::nameFor($slug),
                'slug' => $slug,
                'created_at' => $now,
                'updated_at' => $now,
            ], $slugs));

            $build->tags()->sync(Tag::query()->whereIn('slug', $slugs)->pluck('id')->all());
        });

        $build->unsetRelation('tags');

        return $build;
    }
}
