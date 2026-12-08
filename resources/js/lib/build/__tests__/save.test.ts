import { describe, expect, it } from 'vite-plus/test';

import { markSavedIfUnchanged, takeSnapshot } from '../save';
import { makeStore } from './test-helpers';

describe('markSavedIfUnchanged', () => {
    it('marks the build as saved when nothing changed during the save', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        const snapshot = takeSnapshot(store);

        expect(markSavedIfUnchanged(store, snapshot)).toBe(true);
        expect(store.getState().dirty).toBe(false);
    });

    it('keeps the unsaved marker when a block was placed while saving', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        const snapshot = takeSnapshot(store);

        store.getState().place(1, 0, 0); // the request is still on its way

        expect(markSavedIfUnchanged(store, snapshot)).toBe(false);
        expect(store.getState().dirty).toBe(true);
    });

    it('keeps the unsaved marker when the title changed while saving', () => {
        const store = makeStore();
        store.getState().setTitle('First');
        const snapshot = takeSnapshot(store);

        store.getState().setTitle('Second');

        expect(markSavedIfUnchanged(store, snapshot)).toBe(false);
        expect(store.getState().dirty).toBe(true);
    });

    it('keeps the unsaved marker when something was undone while saving', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);
        const snapshot = takeSnapshot(store);

        store.getState().undo();

        expect(markSavedIfUnchanged(store, snapshot)).toBe(false);
        expect(store.getState().dirty).toBe(true);
    });
});
