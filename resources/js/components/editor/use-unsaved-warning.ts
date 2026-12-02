import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { useStore } from 'zustand';

import type { EditorStore } from '@/lib/build/store';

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

        // Only page changes (GET). Saving is a PUT and must go through.
        const removeListener = router.on('before', (event) => {
            if (event.detail.visit.method !== 'get') {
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
