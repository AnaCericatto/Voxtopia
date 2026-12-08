import type { ReactNode } from 'react';

import { useIsClient } from '@/hooks/use-is-client';

type ClientOnlyProps = {
    children: ReactNode;
    /** Drawn on the server and until the browser takes over. */
    fallback?: ReactNode;
};

/**
 * Draws its children only in the browser. The 3D scenes need it: they make a canvas texture,
 * and there is no `document` on the server.
 */
export function ClientOnly({ children, fallback = null }: ClientOnlyProps) {
    return useIsClient() ? children : fallback;
}

/** What the server draws in place of a 3D view. */
export function SceneFallback() {
    return (
        <div
            role="status"
            className="flex size-full items-center justify-center text-sm text-muted-foreground"
        >
            Loading the 3D view…
        </div>
    );
}
