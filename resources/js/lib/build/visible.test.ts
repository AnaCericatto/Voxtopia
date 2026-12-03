import { describe, expect, it } from 'vite-plus/test';

import type { Block } from './state';
import { visibleBlocksByPiece } from './visible';

function block(x: number, y: number, piece: number): [number, Block] {
    return [x + y * 10, { x, y, z: 0, piece, rotation: 0, step: 0 }];
}

describe('visibleBlocksByPiece', () => {
    const blocks = new Map([
        block(0, 0, 0),
        block(1, 0, 1),
        block(2, 1, 0),
        block(3, 2, 1),
    ]);

    it('groups the blocks by palette piece', () => {
        const groups = visibleBlocksByPiece(blocks, 3, null);

        expect(groups.map((group) => group.map((b) => b.x))).toEqual([
            [0, 2],
            [1, 3],
            [],
        ]);
    });

    it('leaves out the blocks above the layer', () => {
        const groups = visibleBlocksByPiece(blocks, 2, 1);

        expect(groups.map((group) => group.map((b) => b.x))).toEqual([
            [0, 2],
            [1],
        ]);
    });

    it('leaves out the blocks of steps after the last shown one', () => {
        const staged = new Map<number, Block>([
            [0, { x: 0, y: 0, z: 0, piece: 0, rotation: 0, step: 0 }],
            [1, { x: 1, y: 0, z: 0, piece: 0, rotation: 0, step: 1 }],
            [2, { x: 2, y: 0, z: 0, piece: 1, rotation: 0, step: 2 }],
        ]);

        expect(
            visibleBlocksByPiece(staged, 2, null, 1).map((g) =>
                g.map((b) => b.x),
            ),
        ).toEqual([[0, 1], []]);
        expect(visibleBlocksByPiece(staged, 2, null).flat()).toHaveLength(3);
    });

    it('applies the layer and the step limits together', () => {
        const staged = new Map<number, Block>([
            [0, { x: 0, y: 0, z: 0, piece: 0, rotation: 0, step: 0 }],
            [1, { x: 1, y: 1, z: 0, piece: 0, rotation: 0, step: 0 }],
            [2, { x: 2, y: 0, z: 0, piece: 0, rotation: 0, step: 1 }],
        ]);

        expect(
            visibleBlocksByPiece(staged, 1, 0, 0)
                .flat()
                .map((b) => b.x),
        ).toEqual([0]);
    });

    it('keeps the blocks on the layer itself', () => {
        expect(visibleBlocksByPiece(blocks, 2, 0).flat()).toHaveLength(2);
    });
});
