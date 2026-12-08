import { describe, expect, it } from 'vite-plus/test';

import { cellKey } from '../state';
import { makeStore } from './test-helpers';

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
