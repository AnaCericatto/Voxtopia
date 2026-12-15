import { Head, Link, router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { BuildCard } from '@/components/builds/build-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    cleared,
    exploreQuery,
    exploreSorts,
    hasFilters,
    tagLabel,
    withoutAuthor,
    withoutTag,
} from '@/lib/explore';
import { countLabel } from '@/lib/profile';
import { explore } from '@/routes';
import type {
    BuildCard as BuildCardData,
    BuildSort,
    ExploreFilters,
    Game,
    Paginated,
} from '@/types';

type ExploreProps = {
    builds: Paginated<BuildCardData>;
    filters: ExploreFilters;
    games: Game[];
};

const selectClass =
    'h-10 w-full rounded-md border-2 border-foreground bg-card px-2';

/** The address for these filters (and page), for a link. */
const addressOf = (filters: ExploreFilters, page = 1) =>
    explore({ query: exploreQuery(filters, page) });

/** A filter that is on, with a link that turns it off. */
function ActiveFilter({
    label,
    next,
}: {
    label: string;
    next: ExploreFilters;
}) {
    return (
        <li>
            <Link
                href={addressOf(next)}
                only={['builds', 'filters']}
                preserveState
                preserveScroll
                aria-label={`Remove filter ${label}`}
                className="inline-flex items-center gap-1 rounded-md border-2 border-foreground bg-muted px-2 py-0.5 text-sm font-semibold hover:bg-yellow"
            >
                {label}
                <X className="size-3.5" aria-hidden />
            </Link>
        </li>
    );
}

export default function Explore({ builds, filters, games }: ExploreProps) {
    // A new search starts at the first page. Only what the page needs is asked for again: the games do not change.
    const visit = (next: ExploreFilters) => {
        router.get(explore.url(), exploreQuery(next), {
            preserveState: true,
            preserveScroll: true,
            only: ['builds', 'filters'],
        });
    };

    const search = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const typed = new FormData(event.currentTarget).get('q');

        visit({ ...filters, q: typeof typed === 'string' ? typed.trim() : '' });
    };

    const { current_page: page, last_page: lastPage, total } = builds.meta;
    const filtered = hasFilters(filters);

    return (
        <>
            <Head title="Explore">
                {/* Also sent as a header. No search engine lists the builds until there is moderation. */}
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <div className="mx-auto w-full max-w-5xl space-y-5 p-4">
                <h1 className="text-2xl font-bold">Explore</h1>

                {/* The title box is typed into, so it keeps what was typed until the search is sent: it is told to start again when the address changes. */}
                <form
                    key={filters.q}
                    role="search"
                    aria-label="Search builds"
                    onSubmit={search}
                    className="grid gap-3 rounded-md border-2 border-foreground bg-card p-4 shadow-hard sm:grid-cols-[1fr_auto_auto]"
                >
                    <div className="grid gap-1">
                        <Label htmlFor="explore-q">Title</Label>
                        <div className="flex gap-2">
                            <Input
                                id="explore-q"
                                name="q"
                                type="search"
                                defaultValue={filters.q}
                                maxLength={100}
                                placeholder="castle, house, farm..."
                            />
                            <Button type="submit">
                                <Search />
                                Search
                            </Button>
                        </div>
                    </div>

                    <div className="grid gap-1 sm:w-44">
                        <Label htmlFor="explore-game">Game</Label>
                        <select
                            id="explore-game"
                            value={filters.game}
                            onChange={(event) =>
                                visit({ ...filters, game: event.target.value })
                            }
                            className={selectClass}
                        >
                            <option value="">Any game</option>
                            {games.map((game) => (
                                <option key={game.id} value={game.slug}>
                                    {game.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid gap-1 sm:w-44">
                        <Label htmlFor="explore-sort">Order</Label>
                        <select
                            id="explore-sort"
                            value={filters.sort}
                            onChange={(event) =>
                                visit({
                                    ...filters,
                                    sort: event.target.value as BuildSort,
                                })
                            }
                            className={selectClass}
                        >
                            {exploreSorts.map(({ value, label }) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </div>
                </form>

                {(filters.author !== '' || filters.tags.length > 0) && (
                    <ul
                        aria-label="Filters that are on"
                        className="flex flex-wrap items-center gap-2"
                    >
                        {filters.author !== '' && (
                            <ActiveFilter
                                label={`by @${filters.author}`}
                                next={withoutAuthor(filters)}
                            />
                        )}
                        {filters.tags.map((slug) => (
                            <ActiveFilter
                                key={slug}
                                label={tagLabel(slug)}
                                next={withoutTag(filters, slug)}
                            />
                        ))}
                    </ul>
                )}

                <p role="status" className="text-sm text-muted-foreground">
                    {countLabel(total, 'build')}
                    {filtered && (
                        <>
                            {' · '}
                            <Link
                                href={addressOf(cleared(filters))}
                                only={['builds', 'filters']}
                                preserveState
                                preserveScroll
                                className="font-semibold text-foreground underline"
                            >
                                Clear filters
                            </Link>
                        </>
                    )}
                </p>

                {builds.data.length === 0 ? (
                    <div className="rounded-md border-2 border-foreground bg-card p-8 text-center shadow-hard">
                        <p className="font-semibold">
                            {filtered
                                ? 'No builds match these filters'
                                : 'No public builds yet'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {filtered
                                ? 'Try fewer words, or clear the filters.'
                                : 'Builds that people make public with Share in the editor appear here.'}
                        </p>
                    </div>
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {builds.data.map((build) => (
                            <BuildCard key={build.id} build={build} />
                        ))}
                    </ul>
                )}

                {lastPage > 1 && (
                    <nav
                        aria-label="Pages"
                        className="flex items-center justify-between gap-3"
                    >
                        {page > 1 ? (
                            <Button asChild variant="outline">
                                <Link
                                    href={addressOf(filters, page - 1)}
                                    only={['builds', 'filters']}
                                    preserveState
                                    rel="prev"
                                >
                                    Previous
                                </Link>
                            </Button>
                        ) : (
                            <span />
                        )}

                        <span className="text-sm text-muted-foreground">
                            Page {page} of {lastPage}
                        </span>

                        {page < lastPage ? (
                            <Button asChild variant="outline">
                                <Link
                                    href={addressOf(filters, page + 1)}
                                    only={['builds', 'filters']}
                                    preserveState
                                    rel="next"
                                >
                                    Next
                                </Link>
                            </Button>
                        ) : (
                            <span />
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
