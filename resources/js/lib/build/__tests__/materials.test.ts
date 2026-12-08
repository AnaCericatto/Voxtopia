import { describe, expect, it } from 'vite-plus/test';

import { materialsOf, needsForStep, sortByCount } from '../materials';
import { blockEntry, piece } from './test-helpers';

describe('needsForStep', () => {
    const palette = [
        piece(0, { id: 'a', name: 'Red cube' }),
        piece(0, { id: 'b', name: 'Blue cube' }),
    ];

    it('counts the blocks a step adds, per piece, the most used first', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { piece: 0, step: 0 }),
            blockEntry(1, 0, 0, { piece: 1, step: 1 }),
            blockEntry(2, 0, 0, { piece: 1, step: 1 }),
            blockEntry(3, 0, 0, { piece: 0, step: 1 }),
            blockEntry(4, 0, 0, { piece: 1, step: 1 }),
        ]);

        const needs = needsForStep(blocks, palette, 1);

        expect(needs.map((need) => [need.piece.name, need.count])).toEqual([
            ['Blue cube', 3],
            ['Red cube', 1],
        ]);
    });

    it('lists only the pieces the step uses', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { piece: 0, step: 0 }),
            blockEntry(1, 0, 0, { piece: 1, step: 1 }),
        ]);

        expect(needsForStep(blocks, palette, 0)).toHaveLength(1);
    });

    it('is empty for a step without blocks', () => {
        expect(needsForStep(new Map(), palette, 0)).toEqual([]);
    });

    it('orders pieces with the same count by name', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { piece: 1 }),
            blockEntry(1, 0, 0, { piece: 0 }),
        ]);

        expect(
            needsForStep(blocks, palette, 0).map((need) => need.piece.name),
        ).toEqual(['Blue cube', 'Red cube']);
    });
});

describe('sortByCount', () => {
    it('puts the most used piece first, without changing the list it was given', () => {
        const pieces = [
            piece(0, { id: 'a', name: 'Red cube', count: 2 }),
            piece(0, { id: 'b', name: 'Blue cube', count: 9 }),
            piece(0, { id: 'c', name: 'Green cube', count: 9 }),
        ];

        expect(sortByCount(pieces).map((piece) => piece.name)).toEqual([
            'Blue cube',
            'Green cube',
            'Red cube',
        ]);
        expect(pieces[0]?.name).toBe('Red cube');
    });
});

describe('materialsOf', () => {
    it('lists the pieces with their counts, the most used first', () => {
        const red = piece(0, { id: 'a', name: 'Red cube', count: 2 });
        const blue = piece(0, { id: 'b', name: 'Blue cube', count: 9 });

        expect(materialsOf([red, blue])).toEqual([
            { piece: blue, count: 9 },
            { piece: red, count: 2 },
        ]);
    });

    it('counts a piece without a count as 0', () => {
        const red = piece(0, { id: 'a', name: 'Red cube' });

        expect(materialsOf([red])).toEqual([{ piece: red, count: 0 }]);
    });
});
