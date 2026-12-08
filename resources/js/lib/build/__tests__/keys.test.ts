import { describe, expect, it } from 'vite-plus/test';

import { hasCommandKey } from '../keys';
import { keyInput } from './test-helpers';

describe('hasCommandKey', () => {
    it('is true with Ctrl or Cmd', () => {
        expect(hasCommandKey(keyInput('z', { ctrlKey: true }))).toBe(true);
        expect(hasCommandKey(keyInput('z', { metaKey: true }))).toBe(true);
    });

    it('is false for a plain key, and for Shift and Alt alone', () => {
        expect(hasCommandKey(keyInput('z'))).toBe(false);
        expect(hasCommandKey(keyInput('z', { shiftKey: true }))).toBe(false);
        expect(hasCommandKey(keyInput('z', { altKey: true }))).toBe(false);
    });
});
