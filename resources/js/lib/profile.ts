import type { ProfileSort } from '@/types';

/** The ways to order the builds on a profile, in the order of the buttons. */
export const profileSorts: { value: ProfileSort; label: string }[] = [
    { value: 'newest', label: 'Newest' },
    { value: 'liked', label: 'Most liked' },
];

/** "December 2026". In UTC, because the server's dates are, so the month does not depend on the visitor. */
export function memberSince(iso: string): string {
    return new Date(iso).toLocaleDateString('en-CA', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

/** "1 build", "12 builds", "1,204 likes". Only for nouns that add an s. */
export function countLabel(count: number, noun: string): string {
    return `${count.toLocaleString('en-US')} ${noun}${count === 1 ? '' : 's'}`;
}
