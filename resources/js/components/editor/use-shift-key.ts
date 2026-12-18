import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Whether Shift is down, as a ref: a stroke asks at the moment the mouse moves, and nothing needs
 * to draw again when Shift goes down or up.
 *
 * It reads `shiftKey` of every key event (not only the Shift key itself), and lets go when the
 * window loses focus, because a key released in another window sends no event here and Shift
 * would stay "down" forever.
 */
export function useShiftKey(): RefObject<boolean> {
    const held = useRef(false);

    useEffect(() => {
        const update = (event: KeyboardEvent) => {
            held.current = event.shiftKey;
        };
        const release = () => {
            held.current = false;
        };

        window.addEventListener('keydown', update);
        window.addEventListener('keyup', update);
        window.addEventListener('blur', release);

        return () => {
            window.removeEventListener('keydown', update);
            window.removeEventListener('keyup', update);
            window.removeEventListener('blur', release);
        };
    }, []);

    return held;
}
