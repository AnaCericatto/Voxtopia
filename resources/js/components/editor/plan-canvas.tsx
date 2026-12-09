import { Maximize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from 'zustand';

import { Button } from '@/components/ui/button';
import { useElementSize } from '@/hooks/use-element-size';
import { pieceColor } from '@/lib/build/palette';
import type { Hover } from '@/lib/build/picking';
import { planBlocks, planHover } from '@/lib/build/plan';
import { lastShownStep } from '@/lib/build/steps';
import type { EditorStore } from '@/lib/build/store';
import { usesBrush } from '@/lib/build/tool';

import { drawPlan } from './plan-draw';
import { usePlanView } from './use-plan-view';
import { useStroke } from './use-stroke';
import type { StrokeHandlers } from './use-stroke';

type PlanCanvasProps = StrokeHandlers & {
    store: EditorStore;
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
    const box = useElementSize(containerRef);
    const { view, pan, fit, cellAtPoint } = usePlanView(canvasRef, size, box);

    // The cell under the mouse. The cursor is worked out from it while drawing, so it
    // stays right when the tool, the layer or the blocks change under a still mouse.
    const [pointerCell, setPointerCell] = useState<Cell2D | null>(null);
    const pointerCellRef = useRef<Cell2D | null>(null);
    const stroke = useStroke({ onStrokeStart, onStrokeMove, onStrokeEnd });
    const panRef = useRef<{ x: number; y: number } | null>(null);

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
            ghostColor: pieceColor(palette, selectedPiece),
        });
    });

    const cellOf = (event: ReactPointerEvent<HTMLCanvasElement>) =>
        cellAtPoint(event.currentTarget, event.clientX, event.clientY);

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

    return (
        <div ref={containerRef} className="absolute inset-0">
            <canvas
                ref={canvasRef}
                role="img"
                aria-label={`Plan of layer ${layer + 1} seen from above. Edit it with the mouse.`}
                className="absolute inset-0 size-full cursor-crosshair touch-none"
                onContextMenu={(event) => event.preventDefault()}
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);

                    if (event.button === 0) {
                        const target = hoverFor(cellOf(event));

                        if (target !== null) {
                            stroke.start(target);
                        }
                    } else if (event.button === 1 || event.button === 2) {
                        event.preventDefault();
                        panRef.current = { x: event.clientX, y: event.clientY };
                    }
                }}
                onPointerMove={(event) => {
                    if (panRef.current !== null) {
                        pan(
                            event.clientX - panRef.current.x,
                            event.clientY - panRef.current.y,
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

                    const target = hoverFor(cell);

                    if (target !== null) {
                        stroke.move(target);
                    }
                }}
                onPointerUp={(event) => {
                    if (event.button === 0) {
                        stroke.end();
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
                onClick={fit}
                title="Fit the whole grid in the window"
            >
                <Maximize />
                Fit
            </Button>
        </div>
    );
}
