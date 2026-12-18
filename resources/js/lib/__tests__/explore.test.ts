import { describe, expect, it } from 'vite-plus/test';

import type { ExploreFilters } from '@/types';
import {
    authorQuery,
    cleared,
    exploreQuery,
    gameQuery,
    hasFilters,
    tagLabel,
    tagQuery,
    withoutAuthor,
    withoutTag,
} from '../explore';

const none: ExploreFilters = {
    q: '',
    author: '',
    tags: [],
    game: '',
    sort: 'newest',
};

describe('exploreQuery', () => {
    it('is empty when nothing is set, so the address is just /explore', () => {
        expect(exploreQuery(none)).toEqual({});
    });

    it('has only what is set', () => {
        expect(
            exploreQuery({
                q: 'castle',
                author: 'ana_b',
                tags: ['pixel-art', 'castle'],
                game: 'minecraft',
                sort: 'liked',
            }),
        ).toEqual({
            q: 'castle',
            author: 'ana_b',
            tags: ['pixel-art', 'castle'],
            game: 'minecraft',
            sort: 'liked',
        });
    });

    it('leaves out the order when it is the first one, which is the default', () => {
        expect(exploreQuery({ ...none, sort: 'newest' })).not.toHaveProperty(
            'sort',
        );
        expect(exploreQuery({ ...none, sort: 'blocks' })).toEqual({
            sort: 'blocks',
        });
    });

    it('has a page only after the first', () => {
        expect(exploreQuery(none, 1)).not.toHaveProperty('page');
        expect(exploreQuery(none, 3)).toEqual({ page: '3' });
    });
});

describe('changing filters', () => {
    const filters: ExploreFilters = {
        q: 'castle',
        author: 'ana_b',
        tags: ['pixel-art', 'castle'],
        game: 'minecraft',
        sort: 'liked',
    };

    it('removes one tag and keeps the rest', () => {
        expect(withoutTag(filters, 'castle').tags).toEqual(['pixel-art']);
    });

    it('does nothing for a tag that is not there', () => {
        expect(withoutTag(filters, 'farm').tags).toEqual([
            'pixel-art',
            'castle',
        ]);
    });

    it('removes the author', () => {
        expect(withoutAuthor(filters).author).toBe('');
    });

    it('clears every filter but keeps the order', () => {
        expect(cleared(filters)).toEqual({ ...none, sort: 'liked' });
    });

    it('does not change the filters it was given', () => {
        withoutTag(filters, 'castle');
        cleared(filters);

        expect(filters.tags).toEqual(['pixel-art', 'castle']);
    });
});

describe('hasFilters', () => {
    it('is false for no filters, whatever the order', () => {
        expect(hasFilters(none)).toBe(false);
        expect(hasFilters({ ...none, sort: 'blocks' })).toBe(false);
    });

    it('is true for each one that narrows the search', () => {
        expect(hasFilters({ ...none, q: 'a' })).toBe(true);
        expect(hasFilters({ ...none, author: 'a' })).toBe(true);
        expect(hasFilters({ ...none, game: 'minecraft' })).toBe(true);
        expect(hasFilters({ ...none, tags: ['castle'] })).toBe(true);
    });
});

describe('tagLabel', () => {
    it('shows a slug as words', () => {
        expect(tagLabel('pixel-art')).toBe('pixel art');
        expect(tagLabel('castle')).toBe('castle');
    });
});

describe('links into the search', () => {
    it('has one filter each, the same words the search reads', () => {
        expect(tagQuery('pixel-art')).toEqual({ tags: ['pixel-art'] });
        expect(gameQuery('minecraft')).toEqual({ game: 'minecraft' });
        expect(authorQuery('ana_b')).toEqual({ author: 'ana_b' });
    });

    it('is what the page itself would build for the same filter', () => {
        const filters: ExploreFilters = { ...none, tags: ['castle'] };

        expect(tagQuery('castle')).toEqual(exploreQuery(filters));
        expect(gameQuery('minecraft')).toEqual(
            exploreQuery({ ...none, game: 'minecraft' }),
        );
        expect(authorQuery('ana_b')).toEqual(
            exploreQuery({ ...none, author: 'ana_b' }),
        );
    });
});
