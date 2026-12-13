<?php

namespace App\Models;

use App\Enums\BuildVisibility;
use Carbon\CarbonInterface;
use Database\Factories\BuildFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Collection;

/**
 * Only the title is user-editable. user_id, visibility, allow_copy, forked_from_id, data, game_id, block_count and likes_count are written by
 * actions, never by mass assignment.
 *
 * @phpstan-type BuildData array{
 *     version: int,
 *     size: array{w: int, h: int, d: int},
 *     palette: list<string>,
 *     blocks: list<array{int, int, int, int, int, int}>
 * }
 *
 * @property string $id
 * @property string $user_id
 * @property string $title
 * @property BuildVisibility $visibility
 * @property bool $allow_copy
 * @property BuildData $data
 * @property int $block_count
 * @property int $likes_count
 * @property int $version
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property CarbonInterface|null $deleted_at
 * @property string|null $forked_from_id
 * @property string|null $game_id
 */
#[Fillable(['title'])]
class Build extends Model
{
    /** @use HasFactory<BuildFactory> */
    use HasFactory, HasUlids, MassPrunable, SoftDeletes;

    protected function casts(): array
    {
        return [
            'visibility' => BuildVisibility::class,
            'allow_copy' => 'boolean',
            'data' => 'array',
            'block_count' => 'integer',
            'likes_count' => 'integer',
            'version' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * The build this one was copied from. Null when it was made from scratch, and also when
     * the original was deleted (a soft-deleted build is not found).
     *
     * @return BelongsTo<Build, $this>
     */
    public function forkedFrom(): BelongsTo
    {
        return $this->belongsTo(self::class, 'forked_from_id');
    }

    /**
     * What `model:prune` removes for good: builds deleted more than `builds.trash_days` days ago.
     * Their steps, materials and likes go with them (cascade), and copies of them lose only the link.
     *
     * @return Builder<Build>
     */
    public function prunable(): Builder
    {
        return static::onlyTrashed()->where('deleted_at', '<=', now()->subDays(config()->integer('builds.trash_days')));
    }

    /**
     * The people who liked this build. `likes_count` is the number of rows here: change
     * both together with SetLike, never by hand.
     *
     * @return BelongsToMany<User, $this>
     */
    public function likers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'likes')->withPivot('created_at');
    }

    /** @return HasMany<BuildStep, $this> */
    public function steps(): HasMany
    {
        return $this->hasMany(BuildStep::class)->orderBy('position');
    }

    /** @return BelongsToMany<Piece, $this> */
    public function pieces(): BelongsToMany
    {
        return $this->belongsToMany(Piece::class, 'build_pieces')->withPivot('count');
    }

    /**
     * The tags of the build, by name. Set them with ChangeTags, which makes the ones that do not exist yet.
     *
     * @return BelongsToMany<Tag, $this>
     */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class, 'build_tag')->orderBy('tags.name');
    }

    /**
     * The game the build is for. Null means "general / any game".
     *
     * @return BelongsTo<Game, $this>
     */
    public function game(): BelongsTo
    {
        return $this->belongsTo(Game::class);
    }

    /**
     * The palette pieces in palette order, so a block's palette index points at the right one.
     *
     * @return Collection<int, Piece|null>
     */
    public function palettePieces(): Collection
    {
        $ids = $this->data['palette'];

        $pieces = Piece::query()->whereIn('id', $ids)->get()->keyBy('id');

        // A missing piece would be null. M4 (rule R2) decides what to show then.
        return collect($ids)->map(fn (string $id) => $pieces->get($id));
    }
}
