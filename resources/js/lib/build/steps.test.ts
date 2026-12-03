import { describe, expect, it } from 'vite-plus/test';

import type { Block } from './state';
import { countByStep, isStepShown, lastShownStep } from './steps';

function blockIn(step: number, x: number): [number, Block] {
    return [x, { x, y: 0, z: 0, piece: 0, rotation: 0, step }];
}

describe('countByStep', () => {
    it('counts the blocks of each step', () => {
        const blocks = new Map([
            blockIn(0, 0),
            blockIn(0, 1),
            blockIn(2, 2),
            blockIn(2, 3),
            blockIn(2, 4),
        ]);

        expect(countByStep(blocks, 3)).toEqual([2, 0, 3]);
    });

    it('gives a zero for every step of an empty build', () => {
        expect(countByStep(new Map(), 4)).toEqual([0, 0, 0, 0]);
    });

    it('ignores a block that points at a step that does not exist', () => {
        const blocks = new Map([blockIn(0, 0), blockIn(5, 1), blockIn(-1, 2)]);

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
