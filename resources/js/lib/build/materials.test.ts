import { describe, expect, it } from 'vite-plus/test';

import type { PieceDescriptor } from '@/types';

import { materialsOf, needsForStep, sortByCount } from './materials';
import type { Block } from './state';

const pieceNamed = (id: string, name: string, count?: number) =>
    ({
        id,
        name,
        kind: 'cube',
        base_color: '#ff0000',
        is_official: true,
        count,
    }) as PieceDescriptor;

const blockAt = (
    x: number,
    y: number,
    z: number,
    piece = 0,
    step = 0,
): [number, Block] => [x, { x, y, z, piece, rotation: 0, step }];

describe('needsForStep', () => {
    const palette = [pieceNamed('a', 'Red cube'), pieceNamed('b', 'Blue cube')];

    it('counts the blocks a step adds, per piece, the most used first', () => {
        const blocks = new Map([
            blockAt(0, 0, 0, 0, 0),
            blockAt(1, 0, 0, 1, 1),
            blockAt(2, 0, 0, 1, 1),
            blockAt(3, 0, 0, 0, 1),
            blockAt(4, 0, 0, 1, 1),
        ]);

        const needs = needsForStep(blocks, palette, 1);

        expect(needs.map((need) => [need.piece.name, need.count])).toEqual([
            ['Blue cube', 3],
            ['Red cube', 1],
        ]);
    });

    it('lists only the pieces the step uses', () => {
        const blocks = new Map([
            blockAt(0, 0, 0, 0, 0),
            blockAt(1, 0, 0, 1, 1),
        ]);

        expect(needsForStep(blocks, palette, 0)).toHaveLength(1);
    });

    it('is empty for a step without blocks', () => {
        expect(needsForStep(new Map(), palette, 0)).toEqual([]);
    });

    it('orders pieces with the same count by name', () => {
        const blocks = new Map([blockAt(0, 0, 0, 1), blockAt(1, 0, 0, 0)]);

        expect(
            needsForStep(blocks, palette, 0).map((need) => need.piece.name),
        ).toEqual(['Blue cube', 'Red cube']);
    });
});

describe('sortByCount', () => {
    it('puts the most used piece first, without changing the list it was given', () => {
        const pieces = [
            pieceNamed('a', 'Red cube', 2),
            pieceNamed('b', 'Blue cube', 9),
            pieceNamed('c', 'Green cube', 9),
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
        const red = pieceNamed('a', 'Red cube', 2);
        const blue = pieceNamed('b', 'Blue cube', 9);

        expect(materialsOf([red, blue])).toEqual([
            { piece: blue, count: 9 },
            { piece: red, count: 2 },
        ]);
    });

    it('counts a piece without a count as 0', () => {
        const red = pieceNamed('a', 'Red cube');

        expect(materialsOf([red])).toEqual([{ piece: red, count: 0 }]);
    });
});
