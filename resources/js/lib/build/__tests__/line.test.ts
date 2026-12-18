import { describe, expect, it } from 'vite-plus/test';

import { dominantAxis, lineAlong } from '../line';

const cell = (x: number, y: number, z: number) => ({ x, y, z });

describe('dominantAxis', () => {
    it('is the axis the mouse went farthest on', () => {
        expect(dominantAxis(cell(0, 0, 0), cell(5, 0, 2), ['x', 'z'])).toBe(
            'x',
        );
        expect(dominantAxis(cell(0, 0, 0), cell(1, 0, -4), ['x', 'z'])).toBe(
            'z',
        );
    });

    it('is null while the mouse has not left the cell', () => {
        expect(
            dominantAxis(cell(2, 1, 3), cell(2, 1, 3), ['x', 'z']),
        ).toBeNull();
    });

    it('looks only at the axes it is given', () => {
        // y is the farthest, but it is not allowed
        expect(dominantAxis(cell(0, 0, 0), cell(1, 9, 0), ['x', 'z'])).toBe(
            'x',
        );
        expect(
            dominantAxis(cell(0, 0, 0), cell(0, 9, 0), ['x', 'z']),
        ).toBeNull();
    });

    it('takes the first axis on a tie', () => {
        expect(dominantAxis(cell(0, 0, 0), cell(3, 0, 3), ['x', 'z'])).toBe(
            'x',
        );
        expect(dominantAxis(cell(0, 0, 0), cell(3, 0, 3), ['z', 'x'])).toBe(
            'z',
        );
    });
});

describe('lineAlong', () => {
    it('has every cell from the start to the distance reached, both ends included', () => {
        expect(lineAlong(cell(1, 0, 2), cell(4, 0, 2), 'x')).toEqual([
            cell(1, 0, 2),
            cell(2, 0, 2),
            cell(3, 0, 2),
            cell(4, 0, 2),
        ]);
    });

    it('goes backwards too', () => {
        expect(lineAlong(cell(3, 0, 0), cell(1, 0, 0), 'x')).toEqual([
            cell(3, 0, 0),
            cell(2, 0, 0),
            cell(1, 0, 0),
        ]);
    });

    it('stays straight: the other coordinates are those of the start', () => {
        const line = lineAlong(cell(0, 2, 5), cell(3, 9, 1), 'x');

        expect(line.map((c) => [c.y, c.z])).toEqual([
            [2, 5],
            [2, 5],
            [2, 5],
            [2, 5],
        ]);
    });

    it('is one cell when the mouse has not moved on that axis', () => {
        expect(lineAlong(cell(2, 2, 2), cell(2, 5, 7), 'x')).toEqual([
            cell(2, 2, 2),
        ]);
    });

    it('can go up', () => {
        expect(
            lineAlong(cell(0, 1, 0), cell(0, 3, 0), 'y').map((c) => c.y),
        ).toEqual([1, 2, 3]);
    });
});
