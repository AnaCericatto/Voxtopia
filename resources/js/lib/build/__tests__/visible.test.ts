import { describe, expect, it } from 'vite-plus/test';

import { blockEntry } from './test-helpers';
import { visibleBlocksByPiece } from '../visible';

describe('visibleBlocksByPiece', () => {
    const blocks = new Map([
        blockEntry(0, 0, 0, { piece: 0 }),
        blockEntry(1, 0, 0, { piece: 1 }),
        blockEntry(2, 1, 0, { piece: 0 }),
        blockEntry(3, 2, 0, { piece: 1 }),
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
        const staged = new Map([
            blockEntry(0, 0, 0, { step: 0 }),
            blockEntry(1, 0, 0, { step: 1 }),
            blockEntry(2, 0, 0, { piece: 1, step: 2 }),
        ]);

        expect(
            visibleBlocksByPiece(staged, 2, null, 1).map((g) =>
                g.map((b) => b.x),
            ),
        ).toEqual([[0, 1], []]);
        expect(visibleBlocksByPiece(staged, 2, null).flat()).toHaveLength(3);
    });

    it('applies the layer and the step limits together', () => {
        const staged = new Map([
            blockEntry(0, 0, 0),
            blockEntry(1, 1, 0),
            blockEntry(2, 0, 0, { step: 1 }),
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
