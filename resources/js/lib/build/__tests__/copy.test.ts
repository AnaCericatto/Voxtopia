import { describe, expect, it } from 'vite-plus/test';

import { copyAction } from '../copy';

const base = {
    isOwner: false,
    canCopy: false,
    signedIn: true,
    allowCopy: false,
};

describe('copyAction', () => {
    it('lets the owner duplicate, whatever the other values are', () => {
        expect(copyAction({ ...base, isOwner: true })).toBe('duplicate');
        expect(
            copyAction({
                ...base,
                isOwner: true,
                allowCopy: true,
                canCopy: true,
            }),
        ).toBe('duplicate');
    });

    it('lets a signed-in person copy when the server says they can', () => {
        expect(copyAction({ ...base, canCopy: true, allowCopy: true })).toBe(
            'copy',
        );
    });

    it('shows nothing to a signed-in person when copies are off', () => {
        expect(copyAction(base)).toBeNull();
    });

    it('sends a guest to log in only when copies are allowed', () => {
        expect(copyAction({ ...base, signedIn: false, allowCopy: true })).toBe(
            'login',
        );
        expect(copyAction({ ...base, signedIn: false })).toBeNull();
    });
});
