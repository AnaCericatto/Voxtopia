import { describe, expect, it } from 'vite-plus/test';

import { cellKey } from '../state';
import { makeStore, piece } from './test-helpers';

describe('place', () => {
    it('places a block with the selected piece, rotation and step', () => {
        const store = makeStore({ steps: 2 });
        store.getState().selectPiece(piece(2));
        store.getState().setRotation(3);
        store.getState().setCurrentStep(1);

        const result = store.getState().place(1, 0, 2);

        expect(result).toEqual({
            placed: 1,
            skippedOccupied: 0,
            skippedOutside: 0,
            skippedLimit: 0,
        });

        const { build } = store.getState();

        expect(build.blocks.get(cellKey(build.size, 1, 0, 2))).toEqual({
            x: 1,
            y: 0,
            z: 2,
            piece: 1,
            rotation: 3,
            step: 1,
        });
    });

    it('does nothing before a piece is chosen', () => {
        const store = makeStore({ palette: [] });

        const result = store.getState().place(0, 0, 0);

        expect(result.placed).toBe(0);
        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().dirty).toBe(false);
    });

    it('leaves an occupied cell alone (no replacing)', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().selectPiece(piece(2));

        const result = store.getState().place(0, 0, 0);

        expect(result.placed).toBe(0);
        expect(result.skippedOccupied).toBe(1);

        const { build } = store.getState();

        expect(build.blocks.get(cellKey(build.size, 0, 0, 0))?.piece).toBe(0);
    });

    it('skips cells outside the grid', () => {
        const store = makeStore();

        expect(store.getState().place(6, 0, 0).skippedOutside).toBe(1);
        expect(store.getState().place(0, 0, -1).skippedOutside).toBe(1);
        expect(store.getState().place(0, 5, 0).skippedOutside).toBe(1);
        expect(store.getState().build.blocks.size).toBe(0);
    });

    it('marks the build as changed', () => {
        const store = makeStore();

        store.getState().place(0, 0, 0);

        expect(store.getState().dirty).toBe(true);

        store.getState().markSaved();

        expect(store.getState().dirty).toBe(false);
    });
});

describe('the height brush', () => {
    it('fills the layers from the clicked one upwards', () => {
        const store = makeStore();
        store.getState().setBrushHeight(3);

        const result = store.getState().place(2, 1, 2);

        expect(result.placed).toBe(3);

        const ys = [...store.getState().build.blocks.values()]
            .map((block) => block.y)
            .sort((a, b) => a - b);

        expect(ys).toEqual([1, 2, 3]);
    });

    it('places the free cells and says how many were skipped', () => {
        const store = makeStore();
        store.getState().place(2, 2, 2); // occupies the middle layer
        store.getState().setBrushHeight(3);

        const result = store.getState().place(2, 1, 2);

        expect(result).toEqual({
            placed: 2,
            skippedOccupied: 1,
            skippedOutside: 0,
            skippedLimit: 0,
        });
        expect(store.getState().build.blocks.size).toBe(3);
    });

    it('stops at the top of the grid', () => {
        const store = makeStore(); // 5 layers: 0..4
        store.getState().setBrushHeight(4);

        const result = store.getState().place(0, 3, 0);

        expect(result.placed).toBe(2);
        expect(result.skippedOutside).toBe(2);
    });

    it('is one undo step', () => {
        const store = makeStore();
        store.getState().setBrushHeight(3);
        store.getState().place(0, 0, 0);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('stays between 1 and the height of the grid', () => {
        const store = makeStore();

        store.getState().setBrushHeight(0);
        expect(store.getState().brushHeight).toBe(1);

        store.getState().setBrushHeight(99);
        expect(store.getState().brushHeight).toBe(5);
    });
});

describe('the width brush', () => {
    it('places a square, with the clicked cell as its bottom corner', () => {
        const store = makeStore();
        store.getState().setBrushWidth(2);

        const result = store.getState().place(1, 0, 2);

        expect(result.placed).toBe(4);

        const cells = [...store.getState().build.blocks.values()]
            .map((b) => `${b.x},${b.z}`)
            .sort();

        expect(cells).toEqual(['1,2', '1,3', '2,2', '2,3']);
    });

    it('is a box when the height brush is used too (3x3x2)', () => {
        const store = makeStore();
        store.getState().setBrushWidth(3);
        store.getState().setBrushHeight(2);

        const result = store.getState().place(0, 1, 0);

        expect(result.placed).toBe(18);
        expect(store.getState().build.blocks.size).toBe(18);

        const ys = new Set(
            [...store.getState().build.blocks.values()].map((b) => b.y),
        );

        expect([...ys].sort((a, b) => a - b)).toEqual([1, 2]);
    });

    it('is one undo step', () => {
        const store = makeStore();
        store.getState().setBrushWidth(3);
        store.getState().place(0, 0, 0);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('skips the cells outside the grid and the occupied ones', () => {
        const store = makeStore(); // 6 x 5 x 6
        store.getState().place(5, 0, 5);
        store.getState().setBrushWidth(2);

        const result = store.getState().place(5, 0, 4);

        // Cells (5,4) (5,5) (6,4) (6,5): x = 6 is outside, (5,5) is taken.
        expect(result).toEqual({
            placed: 1,
            skippedOccupied: 1,
            skippedOutside: 2,
            skippedLimit: 0,
        });
    });

    it('stops at the block limit', () => {
        const store = makeStore({ limits: { blocks: 5 } });
        store.getState().setBrushWidth(3);

        const result = store.getState().place(0, 0, 0);

        expect(result.placed).toBe(5);
        expect(result.skippedLimit).toBe(4);
    });

    it('removes the same box', () => {
        const store = makeStore();
        store.getState().setBrushWidth(3);
        store.getState().setBrushHeight(2);
        store.getState().place(0, 0, 0);

        store.getState().setBrushWidth(2);
        store.getState().setBrushHeight(1);
        const result = store.getState().remove(1, 0, 1);

        expect(result.removed).toBe(4);
        expect(store.getState().build.blocks.size).toBe(14);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(18);
    });

    it('stays between 1 and the smaller side of the grid', () => {
        const store = makeStore({ size: { w: 6, h: 5, d: 4 } });

        store.getState().setBrushWidth(0);
        expect(store.getState().brushWidth).toBe(1);

        store.getState().setBrushWidth(99);
        expect(store.getState().brushWidth).toBe(4);
    });
});

describe('the block limit', () => {
    it('skips the cells over the limit', () => {
        const store = makeStore({ limits: { blocks: 3 } });
        store.getState().setBrushHeight(5);

        const result = store.getState().place(0, 0, 0);

        expect(result.placed).toBe(3);
        expect(result.skippedLimit).toBe(2);
        expect(store.getState().build.blocks.size).toBe(3);
    });

    it('counts the blocks that are already there', () => {
        const store = makeStore({ limits: { blocks: 3 } });
        store.getState().place(0, 0, 0);
        store.getState().place(1, 0, 0);
        store.getState().place(2, 0, 0);

        expect(store.getState().place(3, 0, 0).skippedLimit).toBe(1);
    });
});
