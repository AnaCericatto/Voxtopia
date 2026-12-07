import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import BuildController from '@/actions/App/Http/Controllers/BuildController';
import { sharingMessage } from '@/lib/build/sharing';
import type { BuildVisibility } from '@/types';

export type Sharing = {
    visibility: BuildVisibility;
    allowCopy: boolean;
};

/**
 * Who can see the build, and whether it can be copied. Every change is saved at once, on
 * its own: it is not part of the editor's Save, and it does not need the build to be saved.
 * What is shown only changes when the server confirms, so the dialog never says more than
 * what is true.
 */
export function useSharing(buildId: string, initial: Sharing) {
    const [sharing, setSharing] = useState(initial);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    // A ref, not state: two quick clicks must not start two requests.
    const busy = useRef(false);

    const change = (patch: Partial<Sharing>) => {
        if (busy.current) {
            return;
        }

        const next = { ...sharing, ...patch };

        busy.current = true;
        setSaving(true);
        setError(undefined);

        router.patch(
            BuildController.updateSharing.url(buildId),
            {
                ...(patch.visibility !== undefined && {
                    visibility: patch.visibility,
                }),
                ...(patch.allowCopy !== undefined && {
                    allow_copy: patch.allowCopy,
                }),
            },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['limits'],
                onSuccess: () => {
                    setSharing(next);
                    toast.success(sharingMessage(next.visibility));
                },
                onError: (errors) => {
                    setError(
                        Object.values(errors)[0] ??
                            'Sharing could not be changed.',
                    );
                },
                onFinish: () => {
                    busy.current = false;
                    setSaving(false);
                },
            },
        );
    };

    return { sharing, saving, error, change };
}
