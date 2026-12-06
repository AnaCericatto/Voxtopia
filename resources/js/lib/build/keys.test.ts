import { describe, expect, it } from 'vite-plus/test';

import { hasCommandKey } from './keys';
import type { KeyInput } from './keys';

const key = (modifiers: Partial<KeyInput>): KeyInput => ({
    key: 'z',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
});

describe('hasCommandKey', () => {
    it('is true with Ctrl or Cmd', () => {
        expect(hasCommandKey(key({ ctrlKey: true }))).toBe(true);
        expect(hasCommandKey(key({ metaKey: true }))).toBe(true);
    });

    it('is false for a plain key, and for Shift and Alt alone', () => {
        expect(hasCommandKey(key({}))).toBe(false);
        expect(hasCommandKey(key({ shiftKey: true }))).toBe(false);
        expect(hasCommandKey(key({ altKey: true }))).toBe(false);
    });
});
