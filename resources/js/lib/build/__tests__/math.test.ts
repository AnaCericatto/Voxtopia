import { describe, expect, it } from 'vite-plus/test';

import { clamp } from '../math';

describe('clamp', () => {
    it('keeps a number that is already between the limits', () => {
        expect(clamp(5, 0, 10)).toBe(5);
    });

    it('brings a number back to the nearest limit', () => {
        expect(clamp(-3, 0, 10)).toBe(0);
        expect(clamp(42, 0, 10)).toBe(10);
    });

    it('accepts the limits themselves', () => {
        expect(clamp(0, 0, 10)).toBe(0);
        expect(clamp(10, 0, 10)).toBe(10);
    });
});
