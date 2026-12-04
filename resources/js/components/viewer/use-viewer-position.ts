import { useCallback, useEffect, useState } from 'react';

import {
    clampPosition,
    isLastPosition,
    nextPosition,
    previousPosition,
} from '@/lib/build/viewer';
import type { ViewerPosition } from '@/lib/build/viewer';

/** How long Play stays on a step before it goes to the next one. */
export const PLAY_INTERVAL_MS = 3000;

/**
 * Where the viewer is (the finished build, then step 1 to n) and how it moves: by hand,
 * with the arrow keys, or with Play. Going anywhere by hand stops Play. Play stops by
 * itself on the last step, and pressing it there starts again from the beginning.
 */
export function useViewerPosition(stepCount: number) {
    const [position, setPosition] = useState<ViewerPosition>(0);
    const [wantsPlay, setWantsPlay] = useState(false);

    const atEnd = isLastPosition(position, stepCount);

    // "Playing" is derived, so reaching the end stops it without a state update.
    const playing = wantsPlay && !atEnd;

    useEffect(() => {
        if (!playing) {
            return;
        }

        const timer = window.setInterval(
            () => setPosition((current) => nextPosition(current, stepCount)),
            PLAY_INTERVAL_MS,
        );

        return () => window.clearInterval(timer);
    }, [playing, stepCount]);

    const goTo = useCallback(
        (target: ViewerPosition) => {
            setWantsPlay(false);
            setPosition(clampPosition(target, stepCount));
        },
        [stepCount],
    );

    const next = useCallback(() => {
        setWantsPlay(false);
        setPosition((current) => nextPosition(current, stepCount));
    }, [stepCount]);

    const previous = useCallback(() => {
        setWantsPlay(false);
        setPosition((current) => previousPosition(current, stepCount));
    }, [stepCount]);

    const togglePlay = useCallback(() => {
        if (playing) {
            setWantsPlay(false);

            return;
        }

        if (atEnd) {
            setPosition(0);
        }

        setWantsPlay(true);
    }, [playing, atEnd]);

    return { position, playing, goTo, next, previous, togglePlay };
}
