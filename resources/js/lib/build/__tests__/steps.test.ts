import { describe, expect, it } from 'vite-plus/test';
import {
    countByStep,
    isStepShown,
    lastShownStep,
    removeStep,
    stepAfterRemoving,
} from '../steps';
import { blockEntry } from './test-helpers';

describe('countByStep', () => {
    it('counts the blocks of each step', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { step: 0 }),
            blockEntry(1, 0, 0, { step: 0 }),
            blockEntry(2, 0, 0, { step: 2 }),
            blockEntry(3, 0, 0, { step: 2 }),
            blockEntry(4, 0, 0, { step: 2 }),
        ]);

        expect(countByStep(blocks, 3)).toEqual([2, 0, 3]);
    });

    it('gives a zero for every step of an empty build', () => {
        expect(countByStep(new Map(), 4)).toEqual([0, 0, 0, 0]);
    });

    it('ignores a block that points at a step that does not exist', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { step: 0 }),
            blockEntry(1, 0, 0, { step: 5 }),
            blockEntry(2, 0, 0, { step: -1 }),
        ]);

        expect(countByStep(blocks, 2)).toEqual([1, 0]);
    });
});

describe('lastShownStep', () => {
    it('is the current step when later steps are hidden', () => {
        expect(lastShownStep(true, 3)).toBe(3);
    });

    it('is null when every step is shown', () => {
        expect(lastShownStep(false, 3)).toBeNull();
    });
});

describe('isStepShown', () => {
    it('shows every step when there is no last step', () => {
        expect(isStepShown(0, null)).toBe(true);
        expect(isStepShown(99, null)).toBe(true);
    });

    it('shows the steps up to the last one, and hides the later ones', () => {
        expect(isStepShown(1, 2)).toBe(true);
        expect(isStepShown(2, 2)).toBe(true);
        expect(isStepShown(3, 2)).toBe(false);
    });
});

describe('stepAfterRemoving', () => {
    it('keeps the steps before the removed one', () => {
        expect(stepAfterRemoving(0, 2)).toBe(0);
        expect(stepAfterRemoving(1, 2)).toBe(1);
    });

    it('sends the removed step to the previous one', () => {
        expect(stepAfterRemoving(2, 2)).toBe(1);
    });

    it('moves the later steps down by one', () => {
        expect(stepAfterRemoving(3, 2)).toBe(2);
        expect(stepAfterRemoving(7, 2)).toBe(6);
    });
});

describe('removeStep', () => {
    it('renumbers the blocks and leaves the other ones as they are', () => {
        const blocks = new Map([
            blockEntry(0, 0, 0, { step: 0 }),
            blockEntry(1, 0, 0, { step: 1 }),
            blockEntry(2, 0, 0, { step: 2 }),
            blockEntry(3, 0, 0, { step: 3 }),
        ]);

        const next = removeStep(blocks, 2);

        expect([...next.values()].map((block) => block.step)).toEqual([
            0, 1, 1, 2,
        ]);
        expect(next.get(0)).toBe(blocks.get(0));
        expect(next.get(1)).toBe(blocks.get(1));
        expect(blocks.get(2)?.step).toBe(2);
    });
});
