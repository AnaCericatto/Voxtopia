<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\TagFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Str;

/**
 * A word people put on a build to find it again ("castle", "pixel-art"). Tags are made by people,
 * so they are lowercase slugs with a length and a count limit, and a tag nobody uses any more is
 * removed by `model:prune`.
 *
 * @property string $id
 * @property string $name
 * @property string $slug
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['name', 'slug'])]
class Tag extends Model
{
    /** @use HasFactory<TagFactory> */
    use HasFactory, HasUlids, MassPrunable;

    /** The most tags one build can have. */
    public const MAX_PER_BUILD = 8;

    public const MIN_LENGTH = 2;

    public const MAX_LENGTH = 30;

    /** What a person typed, as a slug: "  Pixel Art " becomes "pixel-art", "Café" becomes "cafe". Empty when nothing is left. */
    public static function slugFor(string $typed): string
    {
        return Str::slug($typed);
    }

    /** The readable form of a slug, for the page: "pixel-art" is shown as "pixel art". */
    public static function nameFor(string $slug): string
    {
        return str_replace('-', ' ', $slug);
    }

    /** @return BelongsToMany<Build, $this> */
    public function builds(): BelongsToMany
    {
        return $this->belongsToMany(Build::class, 'build_tag');
    }

    /**
     * Tags that no build uses, a day after they were made (the day covers a tag that was just made
     * and is about to be attached). It looks at the table itself, so a build in the trash still
     * counts as using its tags, and they are there if it is brought back. When pieces get tags,
     * their table counts here too.
     *
     * @return Builder<static>
     */
    public function prunable(): Builder
    {
        return static::query()
            ->where('created_at', '<=', now()->subDay())
            ->whereNotExists(fn (QueryBuilder $uses) => $uses
                ->selectRaw('1')
                ->from('build_tag')
                ->whereColumn('build_tag.tag_id', 'tags.id'));
    }
}
