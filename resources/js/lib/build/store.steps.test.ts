import { describe, expect, it } from 'vite-plus/test';

import { makeStore, piece } from './store.helpers';

/**
 * Three steps and three blocks in a row: x = 0 is in step 0, x = 1 in step 1 and x = 2
 * in step 2. The current step is 0 again at the end.
 */
function threeSteps() {
    const store = makeStore({ steps: 3, size: { w: 6, h: 5, d: 6 } });

    for (let step = 0; step < 3; step++) {
        store.getState().setCurrentStep(step);
        store.getState().place(step, 0, 0);
    }

    store.getState().setCurrentStep(0);

    return store;
}

/** The step of the block at (x, 0, 0), or undefined when there is none. */
const stepAt = (store: ReturnType<typeof makeStore>, x: number) =>
    store.getState().build.blocks.get(x)?.step;

describe('assignAt', () => {
    it('moves the block under the brush into the current step', () => {
        const store = threeSteps();

        store.getState().setCurrentStep(2);
        const result = store.getState().assignAt(0, 0, 0);

        expect(result).toEqual({ assigned: 1, unchanged: 0 });
        expect(stepAt(store, 0)).toBe(2);
        expect(stepAt(store, 1)).toBe(1);
    });

    it('changes only the step: the piece, the place and the turn stay', () => {
        const store = threeSteps();
        const before = store.getState().build.blocks.get(1);

        store.getState().setCurrentStep(0);
        store.getState().assignAt(1, 0, 0);

        expect(store.getState().build.blocks.get(1)).toEqual({
            ...before,
            step: 0,
        });
    });

    it('counts blocks that are already in the step, and records nothing for them', () => {
        const store = threeSteps();
        const undoable = store.getState().history.undo.length;

        const result = store.getState().assignAt(0, 0, 0); // already in step 0

        expect(result).toEqual({ assigned: 0, unchanged: 1 });
        expect(store.getState().history.undo).toHaveLength(undoable);
    });

    it('does nothing on an empty cell, and not outside the grid', () => {
        const store = threeSteps();

        expect(store.getState().assignAt(4, 2, 4)).toEqual({
            assigned: 0,
            unchanged: 0,
        });
        expect(store.getState().assignAt(-3, 0, 0)).toEqual({
            assigned: 0,
            unchanged: 0,
        });
        expect(store.getState().assignAt(50, 50, 50)).toEqual({
            assigned: 0,
            unchanged: 0,
        });
    });

    it('follows the brush width and height', () => {
        const store = makeStore({ steps: 2 });

        // One click with a 2 x 2 x 2 brush places a block of 8 cubes, all in step 0.
        store.getState().setBrushWidth(2);
        store.getState().setBrushHeight(2);
        store.getState().place(0, 0, 0);

        expect(store.getState().build.blocks.size).toBe(8);

        store.getState().setCurrentStep(1);
        const result = store.getState().assignAt(0, 0, 0);

        expect(result.assigned).toBe(8);
        expect(
            [...store.getState().build.blocks.values()].every(
                (block) => block.step === 1,
            ),
        ).toBe(true);
    });

    it('makes the blocks dirty and can be undone', () => {
        const store = threeSteps();

        store.getState().markSaved();
        store.getState().setCurrentStep(2);
        store.getState().assignAt(0, 0, 0);

        expect(store.getState().dirty).toBe(true);

        store.getState().undo();

        expect(stepAt(store, 0)).toBe(0);
    });

    it('is one undo step for a whole drag', () => {
        const store = threeSteps();

        store.getState().setCurrentStep(2);
        store.getState().beginStroke();
        store.getState().assignAt(0, 0, 0);
        store.getState().assignAt(1, 0, 0);
        store.getState().endStroke();

        expect(stepAt(store, 0)).toBe(2);
        expect(stepAt(store, 1)).toBe(2);

        store.getState().undo();

        expect(stepAt(store, 0)).toBe(0);
        expect(stepAt(store, 1)).toBe(1);
    });
});

describe('hideLaterSteps', () => {
    it('is off at the start and can be turned on and off', () => {
        const store = makeStore();

        expect(store.getState().hideLaterSteps).toBe(false);

        store.getState().setHideLaterSteps(true);
        expect(store.getState().hideLaterSteps).toBe(true);

        store.getState().setHideLaterSteps(false);
        expect(store.getState().hideLaterSteps).toBe(false);
    });

    it('keeps remove away from blocks of later steps', () => {
        const store = threeSteps();

        store.getState().setBrushWidth(3);
        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(1);

        const result = store.getState().remove(0, 0, 0);

        expect(result.removed).toBe(2); // steps 0 and 1; step 2 is hidden
        expect(stepAt(store, 2)).toBe(2);
    });

    it('keeps replace away from blocks of later steps', () => {
        const store = threeSteps();

        store.getState().selectPiece(piece(2)); // palette index 1
        store.getState().setBrushWidth(3);
        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(0);

        const result = store.getState().replace(0, 0, 0);

        // Only the step 0 block is replaced; the two later blocks keep their piece.
        expect(result).toEqual({ replaced: 1, unchanged: 0 });
        expect(store.getState().build.blocks.get(0)?.piece).toBe(1);
        expect(store.getState().build.blocks.get(1)?.piece).toBe(0);
        expect(store.getState().build.blocks.get(2)?.piece).toBe(0);
    });

    it('keeps assign away from blocks of later steps', () => {
        const store = threeSteps();

        store.getState().setBrushWidth(3);
        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(1);

        const result = store.getState().assignAt(0, 0, 0);

        expect(result).toEqual({ assigned: 1, unchanged: 1 });
        expect(stepAt(store, 2)).toBe(2);
    });

    it('cannot turn or pick a block of a later step', () => {
        const store = threeSteps();

        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(0);

        expect(store.getState().rotateAt(2, 0, 0)).toBe(false);
        expect(store.getState().pick(2, 0, 0)).toBe(false);
        expect(store.getState().rotateAt(0, 0, 0)).toBe(true);
    });

    it('does not place over a hidden block', () => {
        const store = threeSteps();

        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(0);

        const result = store.getState().place(2, 0, 0); // a step 2 block is there

        expect(result.placed).toBe(0);
        expect(result.skippedOccupied).toBe(1);
        expect(stepAt(store, 2)).toBe(2);
    });

    it('lets you change those blocks again once it is turned off', () => {
        const store = threeSteps();

        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(0);
        store.getState().setHideLaterSteps(false);

        expect(store.getState().remove(2, 0, 0).removed).toBe(1);
    });

    it('changes what is hidden when the current step changes', () => {
        const store = threeSteps();

        store.getState().setHideLaterSteps(true);
        store.getState().setCurrentStep(2);

        expect(store.getState().remove(2, 0, 0).removed).toBe(1);
    });
});
