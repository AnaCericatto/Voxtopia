import { describe, expect, it } from 'vite-plus/test';

import { cellKey, insideGrid, nextRotation } from '../state';

const size = { w: 4, h: 3, d: 5 };

describe('cellKey', () => {
    it('numbers the cells layer by layer, then row by row', () => {
        expect(cellKey(size, 0, 0, 0)).toBe(0);
        expect(cellKey(size, 1, 0, 0)).toBe(1);
        expect(cellKey(size, 0, 0, 1)).toBe(4);
        expect(cellKey(size, 0, 1, 0)).toBe(20);
        expect(cellKey(size, 3, 2, 4)).toBe(59);
    });

    it('gives every cell of the grid its own number', () => {
        const keys = new Set<number>();

        for (let y = 0; y < size.h; y++) {
            for (let z = 0; z < size.d; z++) {
                for (let x = 0; x < size.w; x++) {
                    keys.add(cellKey(size, x, y, z));
                }
            }
        }

        expect(keys.size).toBe(size.w * size.h * size.d);
    });
});

describe('insideGrid', () => {
    it('accepts the corners of the grid', () => {
        expect(insideGrid(size, 0, 0, 0)).toBe(true);
        expect(insideGrid(size, 3, 2, 4)).toBe(true);
    });

    it('rejects a cell just outside on any axis', () => {
        expect(insideGrid(size, -1, 0, 0)).toBe(false);
        expect(insideGrid(size, 4, 0, 0)).toBe(false);
        expect(insideGrid(size, 0, -1, 0)).toBe(false);
        expect(insideGrid(size, 0, 3, 0)).toBe(false);
        expect(insideGrid(size, 0, 0, -1)).toBe(false);
        expect(insideGrid(size, 0, 0, 5)).toBe(false);
    });
});

describe('nextRotation', () => {
    it('goes 0, 1, 2, 3 and back to 0', () => {
        expect(nextRotation(0)).toBe(1);
        expect(nextRotation(1)).toBe(2);
        expect(nextRotation(2)).toBe(3);
        expect(nextRotation(3)).toBe(0);
    });
});
