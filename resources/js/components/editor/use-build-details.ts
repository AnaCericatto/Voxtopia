import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import BuildController from '@/actions/App/Http/Controllers/BuildController';
import { withoutTag, withTag } from '@/lib/build/tags';
import type { BuildTag } from '@/types';

type Payload = Record<string, string | string[] | null>;

/**
 * Sends one change at a time, saved at once: the same way as sharing. It is not part of the
 * editor's Save, and the build does not need to be saved first. A second click while one request
 * is running does nothing, and what is shown only changes when the server confirms.
 */
function useImmediateSave(failure: string) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    // A ref, not state: two quick clicks must not start two requests.
    const busy = useRef(false);

    const send = (
        method: 'patch' | 'put',
        url: string,
        data: Payload,
        only: string[],
        onSaved: () => void,
    ) => {
        if (busy.current) {
            return;
        }

        busy.current = true;
        setSaving(true);
        setError(undefined);

        router[method](url, data, {
            preserveScroll: true,
            preserveState: true,
            only,
            onSuccess: onSaved,
            onError: (errors) => setError(Object.values(errors)[0] ?? failure),
            onFinish: () => {
                busy.current = false;
                setSaving(false);
            },
        });
    };

    return { saving, error, send };
}

/** The game of the build. `null` is "general / any game". */
export function useGame(buildId: string, initial: string | null) {
    const [gameId, setGameId] = useState(initial);
    const { saving, error, send } = useImmediateSave(
        'The game could not be changed.',
    );

    const change = (next: string | null) =>
        send(
            'patch',
            BuildController.updateGame.url(buildId),
            { game_id: next },
            ['limits'],
            () => {
                setGameId(next);
                toast.success('Game saved.');
            },
        );

    return { gameId, saving, error, change };
}

/**
 * The tags of the build. They come from the page (`tags`), and after a change the page asks the
 * server for just that prop again, so what is shown is exactly what the server stored, with the
 * slugs it made.
 */
export function useTags(buildId: string, tags: BuildTag[]) {
    const { saving, error, send } = useImmediateSave(
        'The tags could not be saved.',
    );

    const set = (slugs: string[], onSaved?: () => void) =>
        send(
            'put',
            BuildController.updateTags.url(buildId),
            { tags: slugs },
            ['tags'],
            () => onSaved?.(),
        );

    return {
        saving,
        error,
        add: (typed: string, onSaved: () => void) =>
            set(withTag(tags, typed), onSaved),
        remove: (slug: string) => set(withoutTag(tags, slug)),
    };
}
