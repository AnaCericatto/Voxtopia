import { useEffect } from 'react';
import { isInsideDialog, isTypingTarget } from '@/lib/dom';
import { viewerKey } from '@/lib/build/viewer';

/** Left and right arrows go to the previous and the next step. */
export function useViewerShortcuts(
    previous: () => void,
    next: () => void,
): void {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (isTypingTarget(event.target) || isInsideDialog(event.target)) {
                return;
            }

            const action = viewerKey(event);

            if (action === null) {
                return;
            }

            // Stops the page from scrolling sideways.
            event.preventDefault();

            if (action === 'next') {
                next();
            } else {
                previous();
            }
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [previous, next]);
}
