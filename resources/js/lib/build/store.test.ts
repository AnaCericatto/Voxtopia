import { describe, expect, it } from 'vite-plus/test';

import { cellKey } from './state';
import { makeStore, piece } from './store.helpers';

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

    it('places the free cells and says how many were skipped (D9)', () => {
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

describe('remove', () => {
    it('removes a block', () => {
        const store = makeStore();
        store.getState().place(1, 0, 1);

        const result = store.getState().remove(1, 0, 1);

        expect(result.removed).toBe(1);
        expect(store.getState().build.blocks.size).toBe(0);
    });

    it('uses the brush height too (Q3)', () => {
        const store = makeStore();
        store.getState().setBrushHeight(4);
        store.getState().place(0, 0, 0);

        store.getState().setBrushHeight(3);
        const result = store.getState().remove(0, 1, 0);

        expect(result.removed).toBe(3);
        expect(
            [...store.getState().build.blocks.values()].map((b) => b.y),
        ).toEqual([0]);
    });

    it('is one undo step and puts the blocks back', () => {
        const store = makeStore();
        store.getState().setBrushHeight(3);
        store.getState().place(0, 0, 0);
        store.getState().remove(0, 0, 0);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(3);
    });

    it('does nothing on an empty cell', () => {
        const store = makeStore();

        expect(store.getState().remove(3, 3, 3).removed).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });
});

describe('replace', () => {
    /** Two steps, a block of piece 0 in step 0 and one in step 1, selected piece 1. */
    function withBlocks() {
        const store = makeStore({ steps: 2 });
        store.getState().place(0, 0, 0);
        store.getState().setCurrentStep(1);
        store.getState().place(1, 0, 0);
        store.getState().setCurrentStep(0);
        store.getState().selectPiece(piece(2)); // palette index 1

        return store;
    }

    it('changes the piece and keeps the step of each block', () => {
        const store = withBlocks();

        store.getState().setBrushWidth(2);
        const result = store.getState().replace(0, 0, 0);

        expect(result).toEqual({ replaced: 2, unchanged: 0 });

        const blocks = [...store.getState().build.blocks.values()].sort(
            (a, b) => a.x - b.x,
        );

        expect(blocks.map((b) => [b.piece, b.step])).toEqual([
            [1, 0],
            [1, 1],
        ]);
    });

    it('keeps the rotation of the block', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().rotateAt(0, 0, 0);
        store.getState().selectPiece(piece(2));

        store.getState().replace(0, 0, 0);

        expect(store.getState().build.blocks.get(0)?.rotation).toBe(1);
    });

    it('never adds a block to an empty cell', () => {
        const store = withBlocks();
        store.getState().setBrushWidth(3);
        store.getState().setBrushHeight(2);

        store.getState().replace(0, 0, 0);

        expect(store.getState().build.blocks.size).toBe(2);
    });

    it('counts the blocks that already are the selected piece', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);

        const result = store.getState().replace(0, 0, 0);

        expect(result).toEqual({ replaced: 0, unchanged: 1 });
        expect(store.getState().canUndo).toBe(true); // only the place before
    });

    it('does nothing before a piece is chosen', () => {
        const store = makeStore({ palette: [] });

        expect(store.getState().replace(0, 0, 0)).toEqual({
            replaced: 0,
            unchanged: 0,
        });
    });

    it('is one undo step for the whole brush', () => {
        const store = withBlocks();
        store.getState().setBrushWidth(2);
        store.getState().replace(0, 0, 0);

        store.getState().undo();

        const pieces = [...store.getState().build.blocks.values()].map(
            (b) => b.piece,
        );

        expect(pieces).toEqual([0, 0]);
    });
});

describe('rotation (Q1)', () => {
    it('turns a block a quarter turn at a time', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);

        const rotations = [1, 2, 3, 4].map(() => {
            store.getState().rotateAt(0, 0, 0);

            return store.getState().build.blocks.get(0)?.rotation;
        });

        expect(rotations).toEqual([1, 2, 3, 0]);
    });

    it('can be undone', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().rotateAt(0, 0, 0);

        store.getState().undo();

        expect(store.getState().build.blocks.get(0)?.rotation).toBe(0);
    });

    it('does nothing on an empty cell', () => {
        const store = makeStore();

        expect(store.getState().rotateAt(0, 0, 0)).toBe(false);
    });

    it('sets the rotation of the next blocks with turnRotation', () => {
        const store = makeStore();

        store.getState().turnRotation();
        store.getState().turnRotation();
        store.getState().place(0, 0, 0);

        expect(store.getState().build.blocks.get(0)?.rotation).toBe(2);

        store.getState().turnRotation();
        store.getState().turnRotation();

        expect(store.getState().rotation).toBe(0);
    });
});

describe('pick and selectPiece', () => {
    it('pick copies the piece and the rotation of a block', () => {
        const store = makeStore();
        store.getState().selectPiece(piece(2));
        store.getState().setRotation(2);
        store.getState().place(1, 0, 1);
        store.getState().selectPiece(piece(1));
        store.getState().setRotation(0);

        expect(store.getState().pick(1, 0, 1)).toBe(true);

        expect(store.getState().selectedPiece).toBe(1);
        expect(store.getState().rotation).toBe(2);
        expect(store.getState().pick(5, 0, 5)).toBe(false);
    });

    it('adds a new piece to the palette the first time it is chosen', () => {
        const store = makeStore();

        expect(store.getState().selectPiece(piece(9))).toBe(true);

        const { build, selectedPiece, dirty } = store.getState();

        expect(build.palette.map((p) => p.id)).toEqual([
            piece(1).id,
            piece(2).id,
            piece(9).id,
        ]);
        expect(selectedPiece).toBe(2);
        expect(dirty).toBe(false);
    });

    it('does not add a piece twice', () => {
        const store = makeStore();

        store.getState().selectPiece(piece(2));

        expect(store.getState().build.palette).toHaveLength(2);
        expect(store.getState().selectedPiece).toBe(1);
    });

    it('stops at the limit of pieces in use', () => {
        const store = makeStore({ limits: { palette: 2 } });
        store.getState().place(0, 0, 0); // piece 1
        store.getState().selectPiece(piece(2));
        store.getState().place(1, 0, 0); // piece 2

        expect(store.getState().selectPiece(piece(3))).toBe(false);
        expect(store.getState().build.palette).toHaveLength(2);
    });

    it('does not count pieces that were only chosen', () => {
        const store = makeStore({ limits: { palette: 2 } });

        expect(store.getState().selectPiece(piece(3))).toBe(true);
        expect(store.getState().selectPiece(piece(4))).toBe(true);
        expect(store.getState().build.palette).toHaveLength(4);
    });

    it('frees the slot when the last block of a piece is erased', () => {
        const store = makeStore({ limits: { palette: 1 } });
        store.getState().place(0, 0, 0);

        expect(store.getState().selectPiece(piece(2))).toBe(false);

        store.getState().remove(0, 0, 0);

        expect(store.getState().selectPiece(piece(2))).toBe(true);
    });

    it('does not place a piece that has no free slot (for example after an undo)', () => {
        const store = makeStore({ limits: { palette: 1 } });
        store.getState().place(0, 0, 0); // piece 1
        store.getState().remove(0, 0, 0);
        store.getState().selectPiece(piece(2)); // allowed: no piece in use
        store.getState().undo(); // piece 1 is back, so the only slot is taken

        expect(store.getState().place(1, 0, 0).placed).toBe(0);
        expect(store.getState().replace(0, 0, 0).replaced).toBe(0);
    });
});

it('pick switches back to the place tool', () => {
    const store = makeStore();
    store.getState().place(1, 0, 1);
    store.getState().setTool('pick');

    store.getState().pick(1, 0, 1);

    expect(store.getState().tool).toBe('place');
});

it('pick on an empty cell keeps the tool', () => {
    const store = makeStore();
    store.getState().setTool('pick');

    store.getState().pick(1, 0, 1);

    expect(store.getState().tool).toBe('pick');
});

describe('layer', () => {
    it('stays inside the grid', () => {
        const store = makeStore();

        store.getState().setLayer(3);
        expect(store.getState().layer).toBe(3);

        store.getState().setLayer(99);
        expect(store.getState().layer).toBe(4);

        store.getState().setLayer(-2);
        expect(store.getState().layer).toBe(0);
    });
});

describe('hideAboveLayer', () => {
    it('is off at first and can be switched, without counting as a change', () => {
        const store = makeStore();

        expect(store.getState().hideAboveLayer).toBe(false);

        store.getState().setHideAboveLayer(true);

        expect(store.getState().hideAboveLayer).toBe(true);
        expect(store.getState().dirty).toBe(false);
    });
});

describe('undo and redo', () => {
    it('undoes and redoes blocks in order', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().place(1, 0, 0);

        store.getState().undo();
        expect(store.getState().build.blocks.size).toBe(1);

        store.getState().undo();
        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
        expect(store.getState().canRedo).toBe(true);

        store.getState().redo();
        store.getState().redo();
        expect(store.getState().build.blocks.size).toBe(2);
        expect(store.getState().canRedo).toBe(false);
    });

    it('returns false when there is nothing to undo or redo', () => {
        const store = makeStore();

        expect(store.getState().undo()).toBe(false);
        expect(store.getState().redo()).toBe(false);
    });

    it('forgets the redo list after a new change', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().undo();

        store.getState().place(1, 0, 0);

        expect(store.getState().canRedo).toBe(false);
    });

    it('keeps only the last commands (the cap)', () => {
        const store = makeStore({ historyLimit: 3 });

        for (let x = 0; x < 5; x++) {
            store.getState().place(x, 0, 0);
        }

        let undone = 0;
        while (store.getState().undo()) {
            undone++;
        }

        expect(undone).toBe(3);
        expect(store.getState().build.blocks.size).toBe(2);
    });

    it('marks the build as changed even when going back', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        store.getState().markSaved();

        store.getState().undo();

        expect(store.getState().dirty).toBe(true);
    });
});

describe('strokes (a mouse drag)', () => {
    it('is one undo step', () => {
        const store = makeStore();

        store.getState().beginStroke();
        store.getState().place(0, 0, 0);
        store.getState().place(1, 0, 0);
        store.getState().place(2, 0, 0);
        store.getState().endStroke();

        expect(store.getState().build.blocks.size).toBe(3);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('draws while it is in progress', () => {
        const store = makeStore();

        store.getState().beginStroke();
        store.getState().place(0, 0, 0);

        expect(store.getState().build.blocks.size).toBe(1);
        expect(store.getState().canUndo).toBe(false);
    });

    it('leaves no history entry when the changes cancel out', () => {
        const store = makeStore();

        store.getState().beginStroke();
        store.getState().place(0, 0, 0);
        store.getState().remove(0, 0, 0);
        store.getState().endStroke();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('is closed by undo', () => {
        const store = makeStore();
        store.getState().place(5, 0, 5);

        store.getState().beginStroke();
        store.getState().place(0, 0, 0);
        store.getState().undo();

        // The stroke was recorded, then undone; the earlier block is still there.
        expect([...store.getState().build.blocks.keys()]).toEqual([
            cellKey(store.getState().build.size, 5, 0, 5),
        ]);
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
    function threeSteps() {
        const store = makeStore({ steps: 3 });

        // One block per step: x = step.
        for (const step of [0, 1, 2]) {
            store.getState().setCurrentStep(step);
            store.getState().place(step, 0, 0);
        }

        return store;
    }

    const stepOf = (store: ReturnType<typeof makeStore>, x: number) =>
        store.getState().build.blocks.get(x)?.step;

    it('moves its blocks to the previous step and shifts the later ones', () => {
        const store = threeSteps();

        expect(store.getState().deleteStep(1)).toBe(true);

        expect(store.getState().build.steps.map((s) => s.title)).toEqual([
            'Step 1',
            'Step 3',
        ]);
        expect(stepOf(store, 0)).toBe(0);
        expect(stepOf(store, 1)).toBe(0); // was step 1, now with step 0
        expect(stepOf(store, 2)).toBe(1); // was step 2, now step 1
    });

    it('keeps the current step on the same step', () => {
        const store = threeSteps();

        store.getState().setCurrentStep(2);
        store.getState().deleteStep(1);

        expect(store.getState().currentStep).toBe(1);
    });

    it('moves the current step back when it is the deleted one', () => {
        const store = threeSteps();

        store.getState().setCurrentStep(1);
        store.getState().deleteStep(1);

        expect(store.getState().currentStep).toBe(0);
    });

    it('does not delete the first step or a step that does not exist', () => {
        const store = threeSteps();

        expect(store.getState().deleteStep(0)).toBe(false);
        expect(store.getState().deleteStep(3)).toBe(false);
        expect(store.getState().build.steps).toHaveLength(3);
    });

    it('does not delete the only step', () => {
        const store = makeStore();

        expect(store.getState().deleteStep(0)).toBe(false);
    });

    it('clears the undo history', () => {
        const store = threeSteps();
        expect(store.getState().canUndo).toBe(true);

        store.getState().deleteStep(2);

        expect(store.getState().canUndo).toBe(false);
        expect(store.getState().canRedo).toBe(false);
    });
});

describe('toPayload', () => {
    it('is what the save request sends', () => {
        const store = makeStore();
        store.getState().setTitle('My house');
        store.getState().place(1, 0, 0);
        store.getState().place(0, 0, 0);

        const payload = store.getState().toPayload();

        expect(payload.title).toBe('My house');
        expect(payload.steps).toEqual([{ title: 'Step 1', note: null }]);
        expect(payload.data.palette).toEqual([piece(1).id]);
        expect(payload.data.blocks).toEqual([
            [0, 0, 0, 0, 0, 0],
            [1, 0, 0, 0, 0, 0],
        ]);
    });
});
