import { useCallback } from 'react';

type GetInitialsFn = (fullName: string) => string;

function getInitial(name: string): string {
    return Array.from(name)[0] ?? '';
}

export function useInitials(): GetInitialsFn {
    return useCallback((fullName: string): string => {
        const [first = '', ...rest] = fullName.trim().split(/\s+/u);
        const last = rest.at(-1);

        if (last === undefined) {
            return getInitial(first).toUpperCase();
        }

        return `${getInitial(first)}${getInitial(last)}`.toUpperCase();
    }, []);
}
