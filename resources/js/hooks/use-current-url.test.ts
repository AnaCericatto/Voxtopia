import { describe, expect, it, vi } from 'vite-plus/test';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ url: '/builds/123/edit?tab=1' }),
}));

import { useCurrentUrl } from '@/hooks/use-current-url';

describe('useCurrentUrl', () => {
    it('gives the path of the page, without the query', () => {
        expect(useCurrentUrl().currentUrl).toBe('/builds/123/edit');
    });

    it('matches a path exactly', () => {
        const { isCurrentUrl } = useCurrentUrl();

        expect(isCurrentUrl('/builds/123/edit')).toBe(true);
        expect(isCurrentUrl('/builds')).toBe(false);
    });

    it('matches the parent of the path', () => {
        const { isCurrentOrParentUrl } = useCurrentUrl();

        expect(isCurrentOrParentUrl('/builds')).toBe(true);
        expect(isCurrentOrParentUrl('/settings')).toBe(false);
    });

    it('reads a full address by its path, and an address object by its url', () => {
        const { isCurrentUrl } = useCurrentUrl();

        expect(isCurrentUrl('https://voxtopia.test/builds/123/edit')).toBe(
            true,
        );
        expect(isCurrentUrl({ url: '/builds/123/edit', method: 'get' })).toBe(
            true,
        );
    });

    it('answers false for an address it cannot read', () => {
        expect(useCurrentUrl().isCurrentUrl('http://')).toBe(false);
    });

    it('compares with another current address when one is given', () => {
        expect(useCurrentUrl().isCurrentUrl('/settings', '/settings')).toBe(
            true,
        );
    });
});
