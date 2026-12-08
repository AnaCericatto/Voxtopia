import { describe, expect, it } from 'vite-plus/test';

import { brushCells, brushExtent } from '../brush';

const size = { w: 6, h: 5, d: 6 };

describe('brushCells', () => {
    it('is one cell for the smallest brush', () => {
        expect(
            brushCells({ x: 2, y: 1, z: 3 }, { width: 1, height: 1 }),
        ).toEqual([{ x: 2, y: 1, z: 3 }]);
    });

    it('fills the box from the corner towards +x, +y and +z', () => {
        const cells = brushCells({ x: 1, y: 0, z: 1 }, { width: 2, height: 2 });

        expect(cells).toHaveLength(8);
        expect(cells[0]).toEqual({ x: 1, y: 0, z: 1 });
        expect(cells.at(-1)).toEqual({ x: 2, y: 1, z: 2 });
    });

    it('goes layer by layer', () => {
        const ys = brushCells(
            { x: 0, y: 3, z: 0 },
            { width: 2, height: 2 },
        ).map((cell) => cell.y);

        expect(ys).toEqual([3, 3, 3, 3, 4, 4, 4, 4]);
    });

    it('includes cells outside the grid: the caller decides about them', () => {
        const cells = brushCells({ x: 5, y: 0, z: 5 }, { width: 2, height: 1 });

        expect(cells.some((cell) => cell.x === 6 && cell.z === 6)).toBe(true);
    });
});

describe('brushExtent', () => {
    it('is the brush box, cut where it would leave the grid', () => {
        expect(brushExtent({ x: 0, y: 0, z: 0 }, 3, 2, size)).toEqual({
            w: 3,
            h: 2,
            d: 3,
        });
        expect(brushExtent({ x: 5, y: 3, z: 4 }, 3, 4, size)).toEqual({
            w: 1,
            h: 2,
            d: 2,
        });
        expect(brushExtent({ x: 0, y: 4, z: 0 }, 1, 1, size)).toEqual({
            w: 1,
            h: 1,
            d: 1,
        });
    });
});
