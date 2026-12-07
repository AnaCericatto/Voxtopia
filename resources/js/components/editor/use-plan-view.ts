import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

import { cellAt, fitView, panBy, zoomAt } from '@/lib/build/plan';
import type { PlanView } from '@/lib/build/plan';
import type { BuildSize } from '@/types';

type Box = { width: number; height: number };

/** How much one wheel notch zooms: `exp(-deltaY * WHEEL_ZOOM)`. */
const WHEEL_ZOOM = 0.0015;

/**
 * Where the plan is on the canvas: how big the cells are and where the grid starts.
 * By default the whole grid is fitted in the box. Zooming (the wheel) or panning gives
 * the plan a view of its own, and `fit` goes back to fitting.
 */
export function usePlanView(
    canvasRef: RefObject<HTMLCanvasElement | null>,
    size: Pick<BuildSize, 'w' | 'd'>,
    box: Box,
) {
    // `null` means "fit the whole grid".
    const [custom, setCustom] = useState<PlanView | null>(null);
    const view =
        custom ?? (box.width > 0 ? fitView(size, box.width, box.height) : null);

    // Read by the event handlers, which must not go stale.
    const viewRef = useRef<PlanView | null>(null);
    useEffect(() => {
        viewRef.current = view;
    });

    // The wheel zooms. It needs a native listener because React's are passive, and a
    // passive listener cannot stop the page from scrolling.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const onWheel = (event: WheelEvent) => {
            // Shift + wheel is the brush height, handled one level up.
            if (event.shiftKey || viewRef.current === null) {
                return;
            }

            event.preventDefault();

            const rect = canvas.getBoundingClientRect();

            setCustom(
                zoomAt(
                    viewRef.current,
                    Math.exp(-event.deltaY * WHEEL_ZOOM),
                    event.clientX - rect.left,
                    event.clientY - rect.top,
                ),
            );
        };

        canvas.addEventListener('wheel', onWheel, { passive: false });

        return () => canvas.removeEventListener('wheel', onWheel);
    }, [canvasRef]);

    /** Moves the plan by a number of CSS pixels. */
    const pan = useCallback((dx: number, dy: number) => {
        if (viewRef.current !== null) {
            setCustom(panBy(viewRef.current, dx, dy));
        }
    }, []);

    /** Goes back to fitting the whole grid in the box. */
    const fit = useCallback(() => setCustom(null), []);

    /** The cell of the plan under a point of the screen, or null outside the grid. */
    const cellAtPoint = useCallback(
        (canvas: HTMLElement, clientX: number, clientY: number) => {
            if (viewRef.current === null) {
                return null;
            }

            const rect = canvas.getBoundingClientRect();

            return cellAt(
                viewRef.current,
                size,
                clientX - rect.left,
                clientY - rect.top,
            );
        },
        [size],
    );

    return { view, pan, fit, cellAtPoint };
}
