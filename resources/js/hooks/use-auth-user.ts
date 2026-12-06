import { usePage } from '@inertiajs/react';

import type { User } from '@/types';

/** The signed-in user, for pages that only signed-in people can reach. */
export function useAuthUser(): User {
    const { user } = usePage().props.auth;

    if (user === null) {
        throw new Error('This page needs a signed-in user.');
    }

    return user;
}
