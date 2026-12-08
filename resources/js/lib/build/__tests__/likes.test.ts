import { describe, expect, it } from 'vite-plus/test';

import { likeAction, optimisticLike } from '../likes';

const base = { isPublic: true, canLike: false, signedIn: true };

describe('likeAction', () => {
    it('shows nothing when the build is not public', () => {
        expect(
            likeAction({ ...base, isPublic: false, canLike: true }),
        ).toBeNull();
        expect(
            likeAction({ ...base, isPublic: false, signedIn: false }),
        ).toBeNull();
    });

    it('lets a person who may like, like', () => {
        expect(likeAction({ ...base, canLike: true })).toBe('like');
    });

    it('sends a guest to log in', () => {
        expect(likeAction({ ...base, signedIn: false })).toBe('login');
    });

    it('shows only the number to a signed-in person who may not like (the owner)', () => {
        expect(likeAction(base)).toBe('count');
    });
});

describe('optimisticLike', () => {
    const server = { liked: false, count: 3 };

    it('changes nothing when no request is pending', () => {
        expect(optimisticLike(server, null)).toEqual(server);
    });

    it('adds one while a like is on its way', () => {
        expect(optimisticLike(server, true)).toEqual({
            liked: true,
            count: 4,
        });
    });

    it('takes one off while an unlike is on its way', () => {
        expect(optimisticLike({ liked: true, count: 3 }, false)).toEqual({
            liked: false,
            count: 2,
        });
    });

    it('does not count twice once the server already says the same', () => {
        expect(optimisticLike({ liked: true, count: 4 }, true)).toEqual({
            liked: true,
            count: 4,
        });
    });

    it('never goes below zero', () => {
        expect(optimisticLike({ liked: true, count: 0 }, false).count).toBe(0);
    });
});
