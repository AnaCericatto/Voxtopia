import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { useStore } from 'zustand';

import { leavesEditor } from '@/lib/build/save';
import type { EditorStore } from '@/lib/build/store';
import { logout } from '@/routes';

export function useUnsavedWarning(store: EditorStore): void {
    const dirty = useStore(store, (state) => state.dirty);

    useEffect(() => {
        if (!dirty) {
            return;
        }

        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
        };

        window.addEventListener('beforeunload', onBeforeUnload);

        // Leaving the page (a GET, or signing out). Saving and sharing are PUT and PATCH on this
        // page and must go through.
        const removeListener = router.on('before', (event) => {
            const { method, url } = event.detail.visit;

            // `url` is a URL object in current Inertia; String() keeps this safe if it is a string.
            const { pathname } = new URL(String(url), window.location.origin);

            if (!leavesEditor(method, pathname, logout.url())) {
                return;
            }

            return window.confirm(
                'You have unsaved changes. Leave without saving?',
            );
        });

        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            removeListener();
        };
    }, [dirty]);
}
