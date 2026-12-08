import { describe, expect, it } from 'vite-plus/test';

import { makeStore, piece } from './test-helpers';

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

describe('steps', () => {
    it('sends new blocks to the current step', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);

        store.getState().addStep();
        store.getState().place(1, 0, 0);

        const steps = [...store.getState().build.blocks.values()]
            .sort((a, b) => a.x - b.x)
            .map((block) => block.step);

        expect(steps).toEqual([0, 1]);
        expect(store.getState().currentStep).toBe(1);
    });

    it('lets you add a forgotten block to an earlier step', () => {
        const store = makeStore({ steps: 3 });
        store.getState().setCurrentStep(2);
        store.getState().place(0, 0, 0);

        store.getState().setCurrentStep(0);
        store.getState().place(1, 0, 0);

        expect(store.getState().build.blocks.get(1)?.step).toBe(0);
    });

    it('adds a step with a default or a given title', () => {
        const store = makeStore();

        store.getState().addStep();
        store.getState().addStep('Roof');

        expect(store.getState().build.steps.map((s) => s.title)).toEqual([
            'Step 1',
            'Step 2',
            'Roof',
        ]);
    });

    it('stops at the step limit', () => {
        const store = makeStore({ limits: { steps: 2 } });

        expect(store.getState().addStep()).toBe(true);
        expect(store.getState().addStep()).toBe(false);
        expect(store.getState().build.steps).toHaveLength(2);
    });

    it('edits the title and the instructions', () => {
        const store = makeStore();

        store.getState().updateStep(0, { title: 'Walls', note: 'Start here' });

        expect(store.getState().build.steps[0]).toEqual({
            title: 'Walls',
            note: 'Start here',
        });
        expect(store.getState().updateStep(7, { title: 'x' })).toBe(false);
    });

    it('ignores a current step that does not exist', () => {
        const store = makeStore();

        store.getState().setCurrentStep(4);

        expect(store.getState().currentStep).toBe(0);
    });
});

describe('deleteStep', () => {
    function oneBlockPerStep() {
        const store = makeStore({ steps: 3 });

        // One block per step: x = step.
        for (const step of [0, 1, 2]) {
            store.getState().setCurrentStep(step);
            store.getState().place(step, 0, 0);
        }

        return store;
    }

    const stepOfBlock = (store: ReturnType<typeof makeStore>, x: number) =>
        store.getState().build.blocks.get(x)?.step;

    it('moves its blocks to the previous step and shifts the later ones', () => {
        const store = oneBlockPerStep();

        expect(store.getState().deleteStep(1)).toBe(true);

        expect(store.getState().build.steps.map((s) => s.title)).toEqual([
            'Step 1',
            'Step 3',
        ]);
        expect(stepOfBlock(store, 0)).toBe(0);
        expect(stepOfBlock(store, 1)).toBe(0); // was step 1, now with step 0
        expect(stepOfBlock(store, 2)).toBe(1); // was step 2, now step 1
    });

    it('keeps the current step on the same step', () => {
        const store = oneBlockPerStep();

        store.getState().setCurrentStep(2);
        store.getState().deleteStep(1);

        expect(store.getState().currentStep).toBe(1);
    });

    it('moves the current step back when it is the deleted one', () => {
        const store = oneBlockPerStep();

        store.getState().setCurrentStep(1);
        store.getState().deleteStep(1);

        expect(store.getState().currentStep).toBe(0);
    });

    it('does not delete the first step or a step that does not exist', () => {
        const store = oneBlockPerStep();

        expect(store.getState().deleteStep(0)).toBe(false);
        expect(store.getState().deleteStep(3)).toBe(false);
        expect(store.getState().build.steps).toHaveLength(3);
    });

    it('does not delete the only step', () => {
        const store = makeStore();

        expect(store.getState().deleteStep(0)).toBe(false);
    });

    it('clears the undo history', () => {
        const store = oneBlockPerStep();
        expect(store.getState().canUndo).toBe(true);

        store.getState().deleteStep(2);

        expect(store.getState().canUndo).toBe(false);
        expect(store.getState().canRedo).toBe(false);
    });
});
