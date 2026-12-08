import { describe, expect, it } from 'vite-plus/test';

import { buildVisibilities } from '@/types/enums';
import {
    buildLink,
    sharingMessage,
    visibilityLabel,
    visibilityOptions,
} from '../sharing';

describe('visibilityOptions', () => {
    it('offers every visibility once, in the same order as the server enum', () => {
        expect(visibilityOptions.map((option) => option.value)).toEqual([
            ...buildVisibilities,
        ]);
    });

    it('has a label and a description for each', () => {
        for (const option of visibilityOptions) {
            expect(option.label).not.toBe('');
            expect(option.description).not.toBe('');
        }
    });
});

describe('visibilityLabel', () => {
    it.each([
        ['private', 'Private'],
        ['unlisted', 'Unlisted'],
        ['public', 'Public'],
    ] as const)('names %s as %s', (visibility, label) => {
        expect(visibilityLabel(visibility)).toBe(label);
    });
});

describe('sharingMessage', () => {
    it('says something different for each visibility', () => {
        const messages = buildVisibilities.map(sharingMessage);

        expect(new Set(messages).size).toBe(buildVisibilities.length);
    });
});

describe('buildLink', () => {
    it('joins the origin and the path', () => {
        expect(buildLink('https://voxtopia.test', '/builds/abc')).toBe(
            'https://voxtopia.test/builds/abc',
        );
    });

    it('keeps a port', () => {
        expect(buildLink('http://localhost:8000', '/builds/abc')).toBe(
            'http://localhost:8000/builds/abc',
        );
    });
});
