import { useCallback, useEffect, useRef } from 'react';

import type { Hover } from '@/lib/build/picking';

export type StrokeHandlers = {
    /** The left button went down on a cell. */
    onStrokeStart?: (hover: Hover) => void;
    /** With the left button held, the mouse moved to another cell. */
    onStrokeMove?: (hover: Hover) => void;
    /** The left button went up, or the mouse left the view. */
    onStrokeEnd?: () => void;
};

/**
 * Turns the raw pointer events of a view into strokes. The 3D scene and the 2D plan
 * both use it: they only say where the pointer is, and this keeps track of whether a
 * stroke is going on and reports it to the painter.
 *
 * The callbacks live in a ref, so the functions it returns never change and never go
 * stale inside event handlers.
 */
export function useStroke(handlers: StrokeHandlers) {
    const latest = useRef(handlers);
    const drawing = useRef(false);

    useEffect(() => {
        latest.current = handlers;
    });

    /** The button went down on a cell. */
    const start = useCallback((hover: Hover) => {
        drawing.current = true;
        latest.current.onStrokeStart?.(hover);
    }, []);

    /** The pointer reached another cell. Counts only while a stroke is going on. */
    const move = useCallback((hover: Hover) => {
        if (drawing.current) {
            latest.current.onStrokeMove?.(hover);
        }
    }, []);

    /** The button went up. Does nothing when no stroke is going on. */
    const end = useCallback(() => {
        if (!drawing.current) {
            return;
        }

        drawing.current = false;
        latest.current.onStrokeEnd?.();
    }, []);

    return { start, move, end };
}
