import { describe, expect, it } from 'vite-plus/test';
import { keyInput } from './test-helpers';
import {
    clampPosition,
    isLastPosition,
    nextPosition,
    previousPosition,
    stepAtPosition,
    viewerKey,
} from '../viewer';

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
        expect(viewerKey(keyInput('ArrowLeft'))).toBe('previous');
        expect(viewerKey(keyInput('ArrowRight'))).toBe('next');
    });

    it('leaves other keys alone', () => {
        expect(viewerKey(keyInput('ArrowUp'))).toBeNull();
        expect(viewerKey(keyInput('a'))).toBeNull();
    });

    it('leaves arrows with a modifier to the browser', () => {
        for (const extra of [
            { ctrlKey: true },
            { metaKey: true },
            { altKey: true },
            { shiftKey: true },
        ]) {
            expect(viewerKey(keyInput('ArrowLeft', extra))).toBeNull();
        }
    });
});
