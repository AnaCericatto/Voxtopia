import { describe, expect, it } from 'vite-plus/test';

import { colorSchemeFor, parseAppearance } from './appearance';

describe('parseAppearance', () => {
    it('keeps the three valid words', () => {
        expect(parseAppearance('light')).toBe('light');
        expect(parseAppearance('dark')).toBe('dark');
        expect(parseAppearance('system')).toBe('system');
    });

    it('falls back to system for anything else', () => {
        expect(parseAppearance(null)).toBe('system');
        expect(parseAppearance(undefined)).toBe('system');
        expect(parseAppearance('')).toBe('system');
        expect(parseAppearance('Dark')).toBe('system');
        expect(parseAppearance('<script>')).toBe('system');
        expect(parseAppearance(1)).toBe('system');
    });
});

describe('colorSchemeFor', () => {
    it('stays light while the dark theme is not ready', () => {
        expect(colorSchemeFor(true, false)).toBe('light');
        expect(colorSchemeFor(false, false)).toBe('light');
    });

    it('follows the theme once the dark theme is ready', () => {
        expect(colorSchemeFor(true, true)).toBe('dark');
        expect(colorSchemeFor(false, true)).toBe('light');
    });
});
