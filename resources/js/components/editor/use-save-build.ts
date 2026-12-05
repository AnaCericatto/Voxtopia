import { router } from '@inertiajs/react';
import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import BuildController from '@/actions/App/Http/Controllers/BuildController';
import { markSavedIfUnchanged, takeSnapshot } from '@/lib/build/save';
import type { EditorStore } from '@/lib/build/store';

export function useSaveBuild(
    store: EditorStore,
    buildId: string,
    initialVersion: number,
) {
    const version = useRef(initialVersion);
    const [saving, setSaving] = useState(false);
    // A ref, not state: two quick Ctrl+S must not start two requests.
    const busy = useRef(false);

    const save = useCallback(() => {
        if (busy.current || !store.getState().dirty) {
            return;
        }

        busy.current = true;
        setSaving(true);

        const snapshot = takeSnapshot(store);

        router.put(
            BuildController.update.url(buildId),
            { ...store.getState().toPayload(), version: version.current },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['limits'],
                onSuccess: (page) => {
                    version.current = page.props.version as number;
                    markSavedIfUnchanged(store, snapshot);
                    toast.success('Build saved');
                },
                onError: (errors) => {
                    toast.error(
                        Object.values(errors)[0] ??
                            'The build could not be saved.',
                        // These messages say what to do next, so they stay long enough to read.
                        {
                            duration:
                                errors.version || errors.request
                                    ? 15000
                                    : undefined,
                        },
                    );
                },
                onFinish: () => {
                    busy.current = false;
                    setSaving(false);
                },
            },
        );
    }, [store, buildId]);

    return { save, saving };
}
