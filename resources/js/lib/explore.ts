import type { BuildSort, ExploreFilters } from '@/types';

/** The ways to order the search, in the order of the choices. The same words as the BuildSort enum. */
export const exploreSorts: { value: BuildSort; label: string }[] = [
    { value: 'newest', label: 'Newest' },
    { value: 'liked', label: 'Most liked' },
    { value: 'blocks', label: 'Most blocks' },
];

export type ExploreQuery = Record<string, string | string[]>;

/**
 * What goes in the address for these filters: only what is set, so a search with nothing in it is
 * just /explore. The first page has no `page`. A new filter always starts at the first page, so
 * only the page links pass one.
 */
export function exploreQuery(filters: ExploreFilters, page = 1): ExploreQuery {
    const query: ExploreQuery = {};

    if (filters.q !== '') {
        query.q = filters.q;
    }

    if (filters.author !== '') {
        query.author = filters.author;
    }

    if (filters.game !== '') {
        query.game = filters.game;
    }

    if (filters.tags.length > 0) {
        query.tags = filters.tags;
    }

    if (filters.sort !== 'newest') {
        query.sort = filters.sort;
    }

    if (page > 1) {
        query.page = String(page);
    }

    return query;
}

export const tagQuery = (slug: string): ExploreQuery => ({ tags: [slug] });
export const gameQuery = (slug: string): ExploreQuery => ({ game: slug });
export const authorQuery = (username: string): ExploreQuery => ({
    author: username,
});

export function withoutTag(
    filters: ExploreFilters,
    slug: string,
): ExploreFilters {
    return { ...filters, tags: filters.tags.filter((tag) => tag !== slug) };
}

export function withoutAuthor(filters: ExploreFilters): ExploreFilters {
    return { ...filters, author: '' };
}

/** Everything off except the order, which is a way to look and not a filter. */
export function cleared(filters: ExploreFilters): ExploreFilters {
    return { ...filters, q: '', author: '', tags: [], game: '' };
}

/** Whether anything narrows the search. The order does not. */
export function hasFilters(filters: ExploreFilters): boolean {
    return (
        filters.q !== '' ||
        filters.author !== '' ||
        filters.game !== '' ||
        filters.tags.length > 0
    );
}

/** "pixel-art" is shown as "pixel art", like the tag on the build. */
export function tagLabel(slug: string): string {
    return slug.replaceAll('-', ' ');
}
