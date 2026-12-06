import { describe, expect, it } from 'vite-plus/test';
import type { KeyInput } from './keys';
import {
    clampPosition,
    isLastPosition,
    nextPosition,
    previousPosition,
    stepAtPosition,
    viewerKey,
} from './viewer';

const key = (name: string, extra: Partial<KeyInput> = {}): KeyInput => ({
    key: name,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...extra,
});

describe('positions', () => {
    it('shows the finished build at position 0 and step p - 1 after that', () => {
        expect(stepAtPosition(0)).toBeNull();
        expect(stepAtPosition(1)).toBe(0);
        expect(stepAtPosition(3)).toBe(2);
    });

    it('moves forward and back, and stops at both ends', () => {
        expect(nextPosition(0, 3)).toBe(1);
        expect(nextPosition(3, 3)).toBe(3);
        expect(previousPosition(2, 3)).toBe(1);
        expect(previousPosition(0, 3)).toBe(0);
    });

    it('knows the last position', () => {
        expect(isLastPosition(2, 3)).toBe(false);
        expect(isLastPosition(3, 3)).toBe(true);
    });

    it('keeps a position inside the list', () => {
        expect(clampPosition(-4, 3)).toBe(0);
        expect(clampPosition(9, 3)).toBe(3);
        expect(clampPosition(1.8, 3)).toBe(1);
    });
});

describe('viewerKey', () => {
    it('maps the left and right arrows', () => {
        expect(viewerKey(key('ArrowLeft'))).toBe('previous');
        expect(viewerKey(key('ArrowRight'))).toBe('next');
    });

    it('leaves other keys alone', () => {
        expect(viewerKey(key('ArrowUp'))).toBeNull();
        expect(viewerKey(key('a'))).toBeNull();
    });

    it('leaves arrows with a modifier to the browser', () => {
        for (const extra of [
            { ctrlKey: true },
            { metaKey: true },
            { altKey: true },
            { shiftKey: true },
        ]) {
            expect(viewerKey(key('ArrowLeft', extra))).toBeNull();
        }
    });
});
