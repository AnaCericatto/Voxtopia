import { describe, expect, it } from 'vite-plus/test';

import {
    leavesEditor,
    markSavedIfUnchanged,
    saveFailure,
    takeSnapshot,
    versionAfterSave,
} from '../save';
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

describe('versionAfterSave', () => {
    it('takes the version the server reported when it is newer', () => {
        expect(versionAfterSave(5, 4)).toBe(5);
    });

    it('adds one when the page did not bring the version back', () => {
        expect(versionAfterSave(undefined, 4)).toBe(5);
    });

    it('adds one when the reported version is the old one (a partial reload keeps old props)', () => {
        expect(versionAfterSave(4, 4)).toBe(5);
        expect(versionAfterSave(3, 4)).toBe(5);
    });

    it('does not trust a value that is not a whole number', () => {
        expect(versionAfterSave('9', 4)).toBe(5);
        expect(versionAfterSave(7.5, 4)).toBe(5);
        expect(versionAfterSave(null, 4)).toBe(5);
    });
});

describe('saveFailure', () => {
    it('shows the first message of the server', () => {
        expect(saveFailure({ data: 'Block 3 is not valid.' })).toEqual({
            message: 'Block 3 is not valid.',
            long: false,
        });
    });

    it('has a message of its own when the server sent none', () => {
        expect(saveFailure({})).toEqual({
            message: 'The build could not be saved.',
            long: false,
        });
    });

    it('keeps the messages that say what to do next on screen longer', () => {
        expect(saveFailure({ version: 'Reload the page.' }).long).toBe(true);
        expect(saveFailure({ request: 'Session expired.' }).long).toBe(true);
    });
});

describe('leavesEditor', () => {
    it('is true for going to another page', () => {
        expect(leavesEditor('get', '/builds', '/logout')).toBe(true);
    });

    it('is true for signing out', () => {
        expect(leavesEditor('post', '/logout', '/logout')).toBe(true);
    });

    it('is false for saving and for changing the sharing', () => {
        expect(leavesEditor('put', '/builds/abc', '/logout')).toBe(false);
        expect(leavesEditor('patch', '/builds/abc/sharing', '/logout')).toBe(
            false,
        );
    });
});
