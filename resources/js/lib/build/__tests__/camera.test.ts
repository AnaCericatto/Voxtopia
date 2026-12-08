import { describe, expect, it } from 'vite-plus/test';

import { frameBlocks } from '../camera';
import { blockEntry } from './test-helpers';

describe('frameBlocks', () => {
    const size = { w: 64, h: 32, d: 64 };

    it('looks at the middle of the blocks, not the middle of the grid', () => {
        const blocks = new Map([blockEntry(10, 0, 20), blockEntry(13, 5, 23)]);

        // The blocks fill x 10..14, y 0..6 and z 20..24.
        expect(frameBlocks(size, blocks).target).toEqual([12, 3, 22]);
    });

    it('looks at the middle of the grid when there are no blocks', () => {
        expect(frameBlocks(size, new Map()).target).toEqual([32, 16, 32]);
    });

    it('places the camera away from the target, and farther for a bigger build', () => {
        const small = frameBlocks(size, new Map([blockEntry(0, 0, 0)]));
        const big = frameBlocks(
            size,
            new Map([blockEntry(0, 0, 0), blockEntry(40, 20, 40)]),
        );

        const away = (frame: ReturnType<typeof frameBlocks>) =>
            Math.hypot(
                frame.position[0] - frame.target[0],
                frame.position[1] - frame.target[1],
                frame.position[2] - frame.target[2],
            );

        expect(away(small)).toBeGreaterThan(0);
        expect(away(big)).toBeGreaterThan(away(small));
    });

    it('lets the camera go at least as far as the whole grid', () => {
        const frame = frameBlocks(size, new Map([blockEntry(0, 0, 0)]));

        expect(frame.maxDistance).toBeGreaterThanOrEqual(size.w + size.d);
    });
});
