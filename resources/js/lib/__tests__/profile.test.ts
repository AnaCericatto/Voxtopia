import { describe, expect, it } from 'vite-plus/test';

import { countLabel, memberSince } from '../profile';

describe('memberSince', () => {
    it('gives the month and the year', () => {
        expect(memberSince('2026-12-08T15:30:00.000000Z')).toBe(
            'December 2026',
        );
    });

    it('uses UTC, so the last minute of a month stays in that month', () => {
        expect(memberSince('2026-11-30T23:59:00.000000Z')).toBe(
            'November 2026',
        );
    });
});

describe('countLabel', () => {
    it('uses the singular for one', () => {
        expect(countLabel(1, 'build')).toBe('1 build');
    });

    it('uses the plural for zero and for many', () => {
        expect(countLabel(0, 'like')).toBe('0 likes');
        expect(countLabel(12, 'build')).toBe('12 builds');
    });

    it('groups thousands', () => {
        expect(countLabel(1204, 'like')).toBe('1,204 likes');
    });
});
