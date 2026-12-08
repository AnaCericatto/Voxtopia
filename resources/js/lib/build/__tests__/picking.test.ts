import { describe, expect, it } from 'vite-plus/test';

import { axisNormal, floorCell, resolveHover, sameHover } from '../picking';
import type { Hit, Hover } from '../picking';

const size = { w: 6, h: 5, d: 6 };

describe('axisNormal', () => {
    it('keeps the axis a normal points along', () => {
        expect(axisNormal({ x: 0, y: 1, z: 0 })).toEqual({ x: 0, y: 1, z: 0 });
        expect(axisNormal({ x: -1, y: 0, z: 0 })).toEqual({
            x: -1,
            y: 0,
            z: 0,
        });
        expect(axisNormal({ x: 0, y: 0, z: -1 })).toEqual({
            x: 0,
            y: 0,
            z: -1,
        });
    });

    it('rounds small float errors away', () => {
        expect(axisNormal({ x: 0.0001, y: 0.9999, z: -0.0002 })).toEqual({
            x: 0,
            y: 1,
            z: 0,
        });
    });

    it('returns no direction for a zero normal', () => {
        expect(axisNormal({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 0, z: 0 });
    });
});

describe('floorCell', () => {
    it('is the cell of the layer under a point', () => {
        expect(floorCell({ x: 2.7, y: 3, z: 0.1 }, 3)).toEqual({
            x: 2,
            y: 3,
            z: 0,
        });
    });
});

describe('resolveHover with the place tool', () => {
    const block = { x: 2, y: 1, z: 2 };

    it('puts the ghost next to the face that was hit', () => {
        const cases: [Hit, { x: number; y: number; z: number }][] = [
            [
                { kind: 'block', block, normal: { x: 0, y: 1, z: 0 } },
                { x: 2, y: 2, z: 2 },
            ],
            [
                { kind: 'block', block, normal: { x: 1, y: 0, z: 0 } },
                { x: 3, y: 1, z: 2 },
            ],
            [
                { kind: 'block', block, normal: { x: 0, y: 0, z: -1 } },
                { x: 2, y: 1, z: 1 },
            ],
        ];

        for (const [hit, cell] of cases) {
            expect(resolveHover(hit, 'place', size, 0)).toEqual({
                cell,
                mode: 'ghost',
            });
        }
    });

    it('uses the current layer when the floor is hit', () => {
        const hover = resolveHover(
            { kind: 'floor', point: { x: 4.5, y: 2, z: 1.2 } },
            'place',
            size,
            2,
        );

        expect(hover).toEqual({ cell: { x: 4, y: 2, z: 1 }, mode: 'ghost' });
    });

    it('shows nothing outside the grid', () => {
        const edge = { x: 5, y: 4, z: 5 };

        expect(
            resolveHover(
                { kind: 'block', block: edge, normal: { x: 0, y: 1, z: 0 } },
                'place',
                size,
                0,
            ),
        ).toBe(null);
        expect(
            resolveHover(
                { kind: 'block', block: edge, normal: { x: 1, y: 0, z: 0 } },
                'place',
                size,
                0,
            ),
        ).toBe(null);
        expect(
            resolveHover(
                { kind: 'floor', point: { x: 6.2, y: 0, z: 1 } },
                'place',
                size,
                0,
            ),
        ).toBe(null);
    });

    it('shows nothing without a hit', () => {
        expect(resolveHover(null, 'place', size, 0)).toBe(null);
    });
});

describe('resolveHover with the other tools', () => {
    const block = { x: 2, y: 1, z: 2 };

    it.each(['remove', 'replace', 'assign', 'rotate', 'pick'] as const)(
        'outlines the block with %s',
        (tool) => {
            const hover = resolveHover(
                { kind: 'block', block, normal: { x: 0, y: 1, z: 0 } },
                tool,
                size,
                0,
            );

            expect(hover).toEqual({ cell: block, mode: 'outline' });
        },
    );

    it.each(['remove', 'replace', 'assign'] as const)(
        'outlines the cell of the current layer when the floor is hit with %s',
        (tool) => {
            const hover = resolveHover(
                { kind: 'floor', point: { x: 4.5, y: 2, z: 1.2 } },
                tool,
                size,
                2,
            );

            expect(hover).toEqual({
                cell: { x: 4, y: 2, z: 1 },
                mode: 'outline',
            });
        },
    );

    it.each(['remove', 'replace', 'assign'] as const)(
        'shows nothing when the floor is hit outside the grid with %s',
        (tool) => {
            expect(
                resolveHover(
                    { kind: 'floor', point: { x: 6.2, y: 0, z: 1 } },
                    tool,
                    size,
                    0,
                ),
            ).toBe(null);
        },
    );

    it.each(['rotate', 'pick'] as const)(
        'ignores the floor with %s, because it needs a block',
        (tool) => {
            expect(
                resolveHover(
                    { kind: 'floor', point: { x: 1, y: 0, z: 1 } },
                    tool,
                    size,
                    0,
                ),
            ).toBe(null);
        },
    );
});

describe('sameHover', () => {
    const a: Hover = { cell: { x: 1, y: 2, z: 3 }, mode: 'ghost' };

    it('compares cell and mode', () => {
        expect(
            sameHover(a, { cell: { x: 1, y: 2, z: 3 }, mode: 'ghost' }),
        ).toBe(true);
        expect(
            sameHover(a, { cell: { x: 1, y: 2, z: 4 }, mode: 'ghost' }),
        ).toBe(false);
        expect(
            sameHover(a, { cell: { x: 1, y: 2, z: 3 }, mode: 'outline' }),
        ).toBe(false);
        expect(sameHover(a, null)).toBe(false);
        expect(sameHover(null, null)).toBe(true);
    });
});
