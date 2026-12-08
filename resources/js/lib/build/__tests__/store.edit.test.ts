import { describe, expect, it } from 'vite-plus/test';

import { makeStore, piece } from './test-helpers';

describe('remove', () => {
    it('removes a block', () => {
        const store = makeStore();
        store.getState().place(1, 0, 1);

        const result = store.getState().remove(1, 0, 1);

        expect(result.removed).toBe(1);
        expect(store.getState().build.blocks.size).toBe(0);
    });

    it('uses the brush height too', () => {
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

describe('rotation', () => {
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
