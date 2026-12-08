import { describe, expect, it } from 'vite-plus/test';

import { gridLines } from '../grid';

describe('gridLines', () => {
    it('has one line for each grid line in both directions', () => {
        const points = gridLines(3, 2);

        // (3 + 1) + (2 + 1) = 7 lines, 6 numbers each.
        expect(points).toHaveLength(7 * 6);
        expect(points.slice(0, 6)).toEqual([0, 0, 0, 0, 0, 2]);
        expect(points.slice(-6)).toEqual([0, 0, 2, 3, 0, 2]);
    });
});
