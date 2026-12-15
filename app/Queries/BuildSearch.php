<?php

namespace App\Queries;

use App\Enums\BuildSort;
use App\Enums\BuildVisibility;
use App\Models\Build;
use App\Models\Game;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * What the search page finds: public builds that are not deleted, narrowed by what the person asked.
 * It only reads. A filter that matches nothing (a game or an author that does not exist) gives an
 * empty page, not an error: the person typed something, and nothing has it.
 */
final class BuildSearch
{
    public const PER_PAGE = 24;

    /** More words than this in the title box are ignored: every word is one more condition. */
    public const MAX_WORDS = 5;

    /**
     * @param  string|null  $q  words that must all be in the title, in any order, in any capitals
     * @param  string|null  $author  a username (exactly, capitals do not matter)
     * @param  list<string>  $tags  slugs: the build must have every one of them
     * @param  string|null  $game  the slug of a game
     */
    public function __construct(
        private readonly ?string $q = null,
        private readonly ?string $author = null,
        private readonly array $tags = [],
        private readonly ?string $game = null,
        private readonly BuildSort $sort = BuildSort::Newest,
    ) {}

    /**
     * Not the `data` column: it can weigh half a megabyte per build, and a page has 24 of them.
     *
     * @return Builder<Build>
     */
    public function query(): Builder
    {
        $query = Build::query()
            ->select(['id', 'user_id', 'title', 'visibility', 'block_count', 'likes_count', 'game_id', 'created_at', 'updated_at'])
            ->where('visibility', BuildVisibility::Public->value)
            ->with(['owner:id,name,username', 'game:id,name,slug', 'tags:id,name,slug']);

        foreach ($this->words() as $word) {
            // % and _ are wildcards in LIKE, and \ is its escape: a person looking for "100%" means a percent sign.
            $query->where('title', 'ilike', '%'.addcslashes($word, '\\%_').'%');
        }

        if ($this->author !== null && trim($this->author) !== '') {
            $query->whereIn('user_id', User::query()->select('id')->where('username', User::normalizeUsername($this->author)));
        }

        if ($this->game !== null && $this->game !== '') {
            $query->whereIn('game_id', Game::query()->select('id')->where('slug', $this->game));
        }

        $slugs = array_values(array_unique($this->tags));

        if ($slugs !== []) {
            // "Has all of these tags": the builds with as many matching rows as tags asked for. A build
            // cannot have the same tag twice (the primary key of build_tag), so the count is exact.
            $query->whereIn('id', function (QueryBuilder $matching) use ($slugs): void {
                $matching->select('build_tag.build_id')
                    ->from('build_tag')
                    ->join('tags', 'tags.id', '=', 'build_tag.tag_id')
                    ->whereIn('tags.slug', $slugs)
                    ->groupBy('build_tag.build_id')
                    ->havingRaw('count(*) = ?', [count($slugs)]);
            });
        }

        // The id is last in every order, so two builds never swap places between one page and the next.
        match ($this->sort) {
            BuildSort::Newest => $query->orderByDesc('created_at'),
            BuildSort::Liked => $query->orderByDesc('likes_count')->orderByDesc('created_at'),
            BuildSort::Blocks => $query->orderByDesc('block_count')->orderByDesc('created_at'),
        };

        return $query->orderByDesc('id');
    }

    /** @return LengthAwarePaginator<int, Build> */
    public function paginate(int $perPage = self::PER_PAGE, ?int $page = null): LengthAwarePaginator
    {
        return $this->query()->paginate($perPage, page: $page);
    }

    /** @return list<string> */
    private function words(): array
    {
        $words = preg_split('/\s+/', trim($this->q ?? ''), -1, PREG_SPLIT_NO_EMPTY);

        return array_slice($words === false ? [] : $words, 0, self::MAX_WORDS);
    }
}
