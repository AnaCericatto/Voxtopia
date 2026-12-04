import { useEffect } from 'react';
import type { RefObject } from 'react';

import { applyShortcut, shortcutFor, wheelStep } from '@/lib/build/shortcuts';
import type { EditorStore } from '@/lib/build/store';

const NON_TEXT_INPUTS = ['range', 'checkbox', 'radio', 'button'];

/** True when the key press is going into a text field, so shortcuts must stay out of it. */
export function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
        return false;
    }

    if (target instanceof HTMLInputElement) {
        return !NON_TEXT_INPUTS.includes(target.type);
    }

    return (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable
    );
}

export function useEditorShortcuts(
    store: EditorStore,
    canvasArea: RefObject<HTMLElement | null>,
): void {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (isTypingTarget(event.target)) {
                return;
            }

            const action = shortcutFor(event);

            if (action === null) {
                return;
            }

            // Stops the browser's own Ctrl+Z, Page Up and so on.
            event.preventDefault();
            applyShortcut(store, action);
        };

        const onWheel = (event: WheelEvent) => {
            if (!event.shiftKey) {
                return;
            }

            const step = wheelStep(event.deltaX, event.deltaY);

            if (step === 0) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            const state = store.getState();
            state.setBrushHeight(state.brushHeight + step);
        };

        const area = canvasArea.current;

        window.addEventListener('keydown', onKeyDown);
        area?.addEventListener('wheel', onWheel, {
            capture: true,
            passive: false,
        });

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            area?.removeEventListener('wheel', onWheel, { capture: true });
        };
    }, [store, canvasArea]);
}
