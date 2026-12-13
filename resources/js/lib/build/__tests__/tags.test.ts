import { describe, expect, it } from 'vite-plus/test';

import type { BuildTag } from '@/types';
import { canAddTag, withoutTag, withTag } from '../tags';

const tags: BuildTag[] = [
    { name: 'castle', slug: 'castle' },
    { name: 'pixel art', slug: 'pixel-art' },
];

describe('withTag', () => {
    it('adds what was typed after the tags that are there', () => {
        expect(withTag(tags, 'Tower')).toEqual([
            'castle',
            'pixel-art',
            'Tower',
        ]);
    });

    it('sends the typed text as it is, and leaves the slug to the server', () => {
        expect(withTag([], 'Pixel Art')).toEqual(['Pixel Art']);
    });

    it('drops the spaces around the text', () => {
        expect(withTag([], '  tower  ')).toEqual(['tower']);
    });

    it('does not change the list it was given', () => {
        withTag(tags, 'tower');

        expect(tags).toHaveLength(2);
    });
});

describe('withoutTag', () => {
    it('removes one tag by its slug', () => {
        expect(withoutTag(tags, 'castle')).toEqual(['pixel-art']);
    });

    it('changes nothing for a slug that is not there', () => {
        expect(withoutTag(tags, 'tower')).toEqual(['castle', 'pixel-art']);
    });
});

describe('canAddTag', () => {
    it('needs some text', () => {
        expect(canAddTag('', 0, 8)).toBe(false);
        expect(canAddTag('   ', 0, 8)).toBe(false);
        expect(canAddTag('castle', 0, 8)).toBe(true);
    });

    it('needs room for one more', () => {
        expect(canAddTag('castle', 7, 8)).toBe(true);
        expect(canAddTag('castle', 8, 8)).toBe(false);
    });
});
