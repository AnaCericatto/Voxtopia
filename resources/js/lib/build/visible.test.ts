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

    it('keeps the blocks on the layer itself', () => {
        expect(visibleBlocksByPiece(blocks, 2, 0).flat()).toHaveLength(2);
    });
});
