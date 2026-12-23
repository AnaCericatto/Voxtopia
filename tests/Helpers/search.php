<?php

use App\Actions\Builds\ChangeTags;
use App\Models\Build;
use App\Models\User;
use App\Queries\BuildSearch;

/*
|--------------------------------------------------------------------------
| The Explore page and BuildSearch: public builds with tags, and the titles a search finds.
|--------------------------------------------------------------------------
*/

/**
 * A public build for the search tests, with these tags. Its owner is a new user unless one is given.
 *
 * @param  array<string, mixed>  $attributes
 * @param  list<string>  $tags  slugs
 */
function searchBuild(array $attributes = [], array $tags = [], ?User $owner = null): Build
{
    $build = Build::factory()->for($owner ?? User::factory()->create(), 'owner')->public()->create($attributes);

    if ($tags !== []) {
        app(ChangeTags::class)->handle($build, $tags);
    }

    return $build;
}

/**
 * The titles a search finds, in the order it finds them.
 *
 * @return list<string>
 */
function foundTitles(BuildSearch $search): array
{
    /** @var list<string> */
    return $search->query()->pluck('title')->all();
}
