import { describe, expect, it } from 'vite-plus/test';

import { makeStore, piece } from './test-helpers';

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
