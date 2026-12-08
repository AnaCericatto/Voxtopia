import { describe, expect, it } from 'vite-plus/test';

import { createPainter } from '../paint';
import {
    MAX_SCALE,
    MIN_SCALE,
    cellAt,
    fitView,
    panBy,
    planBlocks,
    planHover,
    zoomAt,
} from '../plan';
import { makeStore, must } from './test-helpers';

const size = { w: 10, h: 4, d: 6 };

describe('fitView', () => {
    it('fits the whole grid inside the window, centered', () => {
        const view = fitView(size, 400, 300, 0);

        // 400 / 10 = 40 wide and 300 / 6 = 50 tall: the smaller one wins.
        expect(view.scale).toBe(40);
        expect(view.x).toBe(0);
        expect(view.y).toBe((300 - 6 * 40) / 2);
    });

    it('leaves a margin', () => {
        const view = fitView(size, 400, 300, 20);

        expect(view.scale).toBe(36);
    });

    it('never makes the cells smaller than the minimum or bigger than the maximum', () => {
        expect(fitView(size, 10, 10).scale).toBe(MIN_SCALE);
        expect(fitView(size, 100000, 100000).scale).toBe(MAX_SCALE);
    });
});

describe('cellAt', () => {
    const view = { scale: 10, x: 5, y: 5 };

    it('finds the cell under a point', () => {
        expect(cellAt(view, size, 5, 5)).toEqual({ x: 0, z: 0 });
        expect(cellAt(view, size, 14.9, 24.9)).toEqual({ x: 0, z: 1 });
        expect(cellAt(view, size, 15, 25)).toEqual({ x: 1, z: 2 });
    });

    it('is null outside the grid', () => {
        expect(cellAt(view, size, 4.9, 20)).toBeNull();
        expect(cellAt(view, size, 20, 4.9)).toBeNull();
        expect(cellAt(view, size, 5 + 10 * 10, 20)).toBeNull();
        expect(cellAt(view, size, 20, 5 + 6 * 10)).toBeNull();
    });
});

describe('zoomAt', () => {
    it('keeps the point under the mouse where it is', () => {
        const view = { scale: 10, x: 5, y: 7 };
        const before = cellAt(view, size, 60, 40);
        const zoomed = zoomAt(view, 2, 60, 40);

        expect(zoomed.scale).toBe(20);
        expect(cellAt(zoomed, size, 60, 40)).toEqual(before);
    });

    it('stops at the minimum and the maximum', () => {
        const view = { scale: 10, x: 0, y: 0 };

        expect(zoomAt(view, 0.0001, 0, 0).scale).toBe(MIN_SCALE);
        expect(zoomAt(view, 10000, 0, 0).scale).toBe(MAX_SCALE);
    });

    it('does not move the grid when it is already at the limit', () => {
        const view = { scale: MAX_SCALE, x: 3, y: 4 };

        expect(zoomAt(view, 2, 50, 50)).toEqual(view);
    });
});

describe('panBy', () => {
    it('moves the grid and keeps the zoom', () => {
        expect(panBy({ scale: 10, x: 1, y: 2 }, 5, -3)).toEqual({
            scale: 10,
            x: 6,
            y: -1,
        });
    });
});

describe('planHover', () => {
    it('is null when the mouse is outside the grid', () => {
        const store = makeStore();
        const { build, layer } = store.getState();

        expect(
            planHover(null, 'place', build.size, layer, build.blocks),
        ).toBeNull();
    });

    it('shows a ghost on any cell of the current layer for the place tool', () => {
        const store = makeStore();
        const { build } = store.getState();

        expect(
            planHover({ x: 2, z: 3 }, 'place', build.size, 1, build.blocks),
        ).toEqual({ cell: { x: 2, y: 1, z: 3 }, mode: 'ghost' });
    });

    it('shows an outline on any cell of the current layer for the tools that work on an area', () => {
        const store = makeStore();
        store.getState().place(2, 0, 3);
        const { build } = store.getState();

        for (const tool of ['remove', 'replace', 'assign'] as const) {
            // A cell with a block and an empty cell, on layer 0 and on layer 1.
            for (const [x, z, layer] of [
                [2, 3, 0],
                [1, 1, 0],
                [2, 3, 1],
            ] as const) {
                expect(
                    planHover({ x, z }, tool, build.size, layer, build.blocks),
                ).toEqual({ cell: { x, y: layer, z }, mode: 'outline' });
            }
        }
    });

    it('shows an outline only on cells that have a block for rotate and pick', () => {
        const store = makeStore();
        store.getState().place(2, 0, 3);
        const { build } = store.getState();

        for (const tool of ['rotate', 'pick'] as const) {
            expect(
                planHover({ x: 2, z: 3 }, tool, build.size, 0, build.blocks),
            ).toEqual({ cell: { x: 2, y: 0, z: 3 }, mode: 'outline' });
            expect(
                planHover({ x: 1, z: 1 }, tool, build.size, 0, build.blocks),
            ).toBeNull();
            // The block is on layer 0, not on layer 1.
            expect(
                planHover({ x: 2, z: 3 }, tool, build.size, 1, build.blocks),
            ).toBeNull();
        }
    });

    it('does not point at a block of a hidden step', () => {
        const store = makeStore({ steps: 2 });
        store.getState().setCurrentStep(1);
        store.getState().place(2, 0, 3); // a step 1 block
        const { build } = store.getState();

        // With only step 0 shown, the block is not drawn, so there is nothing to point at.
        expect(
            planHover({ x: 2, z: 3 }, 'pick', build.size, 0, build.blocks, 0),
        ).toBeNull();
        expect(
            planHover({ x: 2, z: 3 }, 'pick', build.size, 0, build.blocks, 1),
        ).toEqual({ cell: { x: 2, y: 0, z: 3 }, mode: 'outline' });
    });
});

describe('planBlocks', () => {
    it('splits the current layer from the one under it and ignores the rest', () => {
        const store = makeStore();

        for (const y of [0, 1, 2, 3]) {
            store.getState().setLayer(y);
            store.getState().place(0, y, 0);
        }

        const { current, below } = planBlocks(store.getState().build.blocks, 2);

        expect(current.map((b) => b.y)).toEqual([2]);
        expect(below.map((b) => b.y)).toEqual([1]);
    });

    it('has nothing below on the ground layer', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);

        expect(planBlocks(store.getState().build.blocks, 0).below).toEqual([]);
    });

    it('leaves out the blocks of steps after the last shown one', () => {
        const store = makeStore({ steps: 2 });
        store.getState().place(0, 0, 0); // step 0
        store.getState().setCurrentStep(1);
        store.getState().place(1, 0, 0); // step 1
        const { blocks } = store.getState().build;

        expect(planBlocks(blocks, 0, 0).current.map((b) => b.x)).toEqual([0]);
        expect(planBlocks(blocks, 0, 1).current).toHaveLength(2);
        expect(planBlocks(blocks, 0).current).toHaveLength(2);
    });
});

describe('painting from the plan', () => {
    it('a drag across the plan places on the current layer, as one undo step', () => {
        const store = makeStore();
        const painter = createPainter(store);
        const { build } = store.getState();
        store.getState().setLayer(2);

        for (const x of [0, 1, 2]) {
            const hover = must(
                planHover(
                    { x, z: 1 },
                    'place',
                    build.size,
                    2,
                    store.getState().build.blocks,
                ),
                'hover',
            );

            if (x === 0) {
                painter.start(hover);
            } else {
                painter.move(hover);
            }
        }

        const totals = painter.end();

        expect(totals?.placed).toBe(3);
        expect(
            [...store.getState().build.blocks.values()].map((b) => b.y),
        ).toEqual([2, 2, 2]);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
    });
});
