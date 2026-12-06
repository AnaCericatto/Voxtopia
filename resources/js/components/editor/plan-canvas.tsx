import { Maximize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from 'zustand';
import { Button } from '@/components/ui/button';
import type { Hover } from '@/lib/build/picking';
import {
    cellAt,
    fitView,
    panBy,
    planBlocks,
    planHover,
    zoomAt,
} from '@/lib/build/plan';
import type { PlanView } from '@/lib/build/plan';
import { lastShownStep } from '@/lib/build/steps';
import type { EditorStore } from '@/lib/build/store';
import { usesBrush } from '@/lib/build/tool';

import { drawPlan } from './plan-draw';

type PlanCanvasProps = {
    store: EditorStore;
    /** The left button went down on a cell. */
    onStrokeStart?: (hover: Hover) => void;
    /** With the left button held, the mouse moved to another cell. */
    onStrokeMove?: (hover: Hover) => void;
    /** The left button went up. */
    onStrokeEnd?: () => void;
};

type Cell2D = { x: number; z: number };

const sameCell = (a: Cell2D | null, b: Cell2D | null): boolean =>
    a === b || (a !== null && b !== null && a.x === b.x && a.z === b.z);

/**
 * The 2D plan: the current layer seen from above (the layer below is faded). It draws
 * on a <canvas> and reports strokes like the 3D scene does, so the same painter and the
 * same tools work in both.
 *
 * Controls: hold the left button to use the tool, the wheel zooms, middle-drag (or
 * right-drag) pans. Shift + wheel changes the brush height (see use-editor-shortcuts).
 */
export function PlanCanvas({
    store,
    onStrokeStart,
    onStrokeMove,
    onStrokeEnd,
}: PlanCanvasProps) {
    const size = useStore(store, (state) => state.build.size);
    const palette = useStore(store, (state) => state.build.palette);
    const blocks = useStore(store, (state) => state.build.blocks);
    const layer = useStore(store, (state) => state.layer);
    const hideLater = useStore(store, (state) => state.hideLaterSteps);
    const currentStep = useStore(store, (state) => state.currentStep);
    const tool = useStore(store, (state) => state.tool);
    const brushWidth = useStore(store, (state) => state.brushWidth);
    const selectedPiece = useStore(store, (state) => state.selectedPiece);

    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [box, setBox] = useState({ width: 0, height: 0 });

    // `null` means "fit the whole grid". Zooming or panning sets a view of our own, and
    // the Fit button goes back to null.
    const [custom, setCustom] = useState<PlanView | null>(null);
    const view =
        custom ?? (box.width > 0 ? fitView(size, box.width, box.height) : null);

    // The cell under the mouse. The cursor is worked out from it while drawing, so it
    // stays right when the tool, the layer or the blocks change under a still mouse.
    const [pointerCell, setPointerCell] = useState<Cell2D | null>(null);
    const pointerCellRef = useRef<Cell2D | null>(null);
    const drawingRef = useRef(false);
    const panRef = useRef<{ x: number; y: number } | null>(null);

    // Read by the event handlers, which must not go stale.
    const viewRef = useRef<PlanView | null>(null);
    const handlers = useRef({ onStrokeStart, onStrokeMove, onStrokeEnd });
    useEffect(() => {
        viewRef.current = view;
        handlers.current = { onStrokeStart, onStrokeMove, onStrokeEnd };
    });

    // Follow the size of the space we are given.
    useEffect(() => {
        const container = containerRef.current;

        if (container === null) {
            return;
        }

        const observer = new ResizeObserver(([entry]) => {
            setBox({
                width: entry.contentRect.width,
                height: entry.contentRect.height,
            });
        });

        observer.observe(container);

        return () => observer.disconnect();
    }, []);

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
                    Math.exp(-event.deltaY * 0.0015),
                    event.clientX - rect.left,
                    event.clientY - rect.top,
                ),
            );
        };

        canvas.addEventListener('wheel', onWheel, { passive: false });

        return () => canvas.removeEventListener('wheel', onWheel);
    }, []);

    const lastShown = lastShownStep(hideLater, currentStep);
    const hover = planHover(pointerCell, tool, size, layer, blocks, lastShown);

    // Draw again whenever anything that is drawn changes.
    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx || view === null || box.width === 0) {
            return;
        }

        const dpr = window.devicePixelRatio || 1;

        // Assigning width or height reallocates the bitmap, even to the same value.
        // drawPlan clears the canvas itself, so only do it when the size changed.
        const pixelWidth = Math.round(box.width * dpr);
        const pixelHeight = Math.round(box.height * dpr);

        if (canvas.width !== pixelWidth) {
            canvas.width = pixelWidth;
        }

        if (canvas.height !== pixelHeight) {
            canvas.height = pixelHeight;
        }

        const { current, below } = planBlocks(blocks, layer, lastShown);

        drawPlan(ctx, {
            width: box.width,
            height: box.height,
            dpr,
            view,
            size,
            layer,
            palette,
            current,
            below,
            hover,
            brushWidth,
            brushed: usesBrush(tool),
            ghostColor:
                selectedPiece === null
                    ? '#ffffff'
                    : (palette[selectedPiece]?.base_color ?? '#ffffff'),
        });
    });

    /** The cell of the plan under a pointer event, or null outside the grid. */
    const cellOf = (event: ReactPointerEvent<HTMLCanvasElement>) => {
        if (viewRef.current === null) {
            return null;
        }

        const rect = event.currentTarget.getBoundingClientRect();

        return cellAt(
            viewRef.current,
            size,
            event.clientX - rect.left,
            event.clientY - rect.top,
        );
    };

    /** What the tool would point at in a cell, worked out from the store as it is now. */
    const hoverFor = (cell: Cell2D | null): Hover | null => {
        const state = store.getState();

        return planHover(
            cell,
            state.tool,
            state.build.size,
            state.layer,
            state.build.blocks,
            lastShownStep(state.hideLaterSteps, state.currentStep),
        );
    };

    const finishStroke = () => {
        if (!drawingRef.current) {
            return;
        }

        drawingRef.current = false;
        handlers.current.onStrokeEnd?.();
    };

    return (
        <div ref={containerRef} className="absolute inset-0">
            <canvas
                ref={canvasRef}
                className="absolute inset-0 size-full cursor-crosshair touch-none"
                onContextMenu={(event) => event.preventDefault()}
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);

                    if (event.button === 0) {
                        const target = hoverFor(cellOf(event));

                        if (target !== null) {
                            drawingRef.current = true;
                            handlers.current.onStrokeStart?.(target);
                        }
                    } else if (event.button === 1 || event.button === 2) {
                        event.preventDefault();
                        panRef.current = { x: event.clientX, y: event.clientY };
                    }
                }}
                onPointerMove={(event) => {
                    if (panRef.current !== null && viewRef.current !== null) {
                        setCustom(
                            panBy(
                                viewRef.current,
                                event.clientX - panRef.current.x,
                                event.clientY - panRef.current.y,
                            ),
                        );
                        panRef.current = { x: event.clientX, y: event.clientY };

                        return;
                    }

                    const cell = cellOf(event);

                    if (sameCell(cell, pointerCellRef.current)) {
                        return;
                    }

                    pointerCellRef.current = cell;
                    setPointerCell(cell);

                    if (drawingRef.current) {
                        const target = hoverFor(cell);

                        if (target !== null) {
                            handlers.current.onStrokeMove?.(target);
                        }
                    }
                }}
                onPointerUp={(event) => {
                    if (event.button === 0) {
                        finishStroke();
                    } else {
                        panRef.current = null;
                    }
                }}
                onPointerLeave={() => {
                    pointerCellRef.current = null;
                    setPointerCell(null);
                }}
            />

            <output className="pointer-events-none absolute top-2 left-2 rounded-md border-2 border-foreground bg-card px-2 py-1 text-xs font-semibold">
                {pointerCell === null
                    ? `Layer ${layer + 1}`
                    : `x ${pointerCell.x + 1} · z ${pointerCell.z + 1} · layer ${layer + 1}`}
            </output>

            <Button
                variant="outline"
                size="sm"
                className="absolute right-2 bottom-2"
                onClick={() => setCustom(null)}
                title="Fit the whole grid in the window"
            >
                <Maximize />
                Fit
            </Button>
        </div>
    );
}
