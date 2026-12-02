import { brushExtent } from '@/lib/build/picking';
import type { Hover } from '@/lib/build/picking';
import type { PlanView } from '@/lib/build/plan';
import type { Block } from '@/lib/build/state';
import type { BuildSize, PieceDescriptor } from '@/types';

// Same neutral colors as the 3D view (floor.tsx): the build must not look different
// because of the site's design.
const BACKGROUND = '#eceff1';
const GROUND_COLOR = '#7bc47f';
const LAYER_COLOR = '#6c8ead';
const LINE_COLOR = '#6b7280';
const BORDER_COLOR = '#374151';
const CURSOR_COLOR = '#4b5563';

export type PlanDrawing = {
    /** The size of the canvas in CSS pixels. */
    width: number;
    height: number;
    /** Device pixels per CSS pixel, so the plan stays sharp on dense screens. */
    dpr: number;
    view: PlanView;
    size: BuildSize;
    layer: number;
    palette: PieceDescriptor[];
    /** The blocks of the current layer, in full color. */
    current: Block[];
    /** The blocks of the layer below, faded. */
    below: Block[];
    hover: Hover | null;
    brushWidth: number;
    /** True for the tools whose cursor is the whole brush (place, remove, replace). */
    brushed: boolean;
    /** The color of the selected piece, used by the ghost. */
    ghostColor: string;
};

/**
 * Draws the plan: the layer's floor, the faded layer below, the grid, the blocks of
 * the current layer and the cursor. It only reads what it is given, so it can be
 * called again for every change.
 */
export function drawPlan(ctx: CanvasRenderingContext2D, d: PlanDrawing): void {
    const { scale, x: ox, y: oy } = d.view;

    ctx.setTransform(d.dpr, 0, 0, d.dpr, 0, 0);
    ctx.clearRect(0, 0, d.width, d.height);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, d.width, d.height);

    const gridWidth = d.size.w * scale;
    const gridDepth = d.size.d * scale;

    // The floor of the current layer: green for the ground, blue above it.
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = d.layer === 0 ? GROUND_COLOR : LAYER_COLOR;
    ctx.fillRect(ox, oy, gridWidth, gridDepth);

    // The layer below, faded, so you can line things up (like tracing paper).
    ctx.globalAlpha = 0.35;

    for (const block of d.below) {
        ctx.fillStyle = d.palette[block.piece]?.base_color ?? '#cccccc';
        ctx.fillRect(ox + block.x * scale, oy + block.z * scale, scale, scale);
    }

    // The grid lines. With tiny cells they would only be noise.
    if (scale >= 8) {
        ctx.globalAlpha = 0.25;
        ctx.strokeStyle = LINE_COLOR;
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let x = 0; x <= d.size.w; x++) {
            ctx.moveTo(ox + x * scale, oy);
            ctx.lineTo(ox + x * scale, oy + gridDepth);
        }

        for (let z = 0; z <= d.size.d; z++) {
            ctx.moveTo(ox, oy + z * scale);
            ctx.lineTo(ox + gridWidth, oy + z * scale);
        }

        ctx.stroke();
    }

    // The blocks of the current layer.
    ctx.globalAlpha = 1;

    for (const block of d.current) {
        const px = ox + block.x * scale;
        const pz = oy + block.z * scale;

        ctx.fillStyle = d.palette[block.piece]?.base_color ?? '#cccccc';
        ctx.fillRect(px, pz, scale, scale);

        if (scale >= 6) {
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, pz + 0.5, scale - 1, scale - 1);
        }
    }

    // The outline of the build area.
    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, gridWidth, gridDepth);

    if (d.hover !== null) {
        drawCursor(ctx, d);
    }
}

/** The brush footprint under the mouse, cut at the edges of the grid like the store does. */
function drawCursor(ctx: CanvasRenderingContext2D, d: PlanDrawing): void {
    const hover = d.hover;

    if (hover === null) {
        return;
    }

    const { w, d: depth } = d.brushed
        ? brushExtent(hover.cell, d.brushWidth, 1, d.size)
        : { w: 1, d: 1 };

    if (w === 0 || depth === 0) {
        return;
    }

    const { scale, x: ox, y: oy } = d.view;
    const px = ox + hover.cell.x * scale;
    const pz = oy + hover.cell.z * scale;

    ctx.globalAlpha = hover.mode === 'ghost' ? 0.55 : 0.45;
    ctx.fillStyle = hover.mode === 'ghost' ? d.ghostColor : '#ffffff';
    ctx.fillRect(px, pz, w * scale, depth * scale);

    ctx.globalAlpha = 1;
    ctx.strokeStyle = CURSOR_COLOR;
    ctx.lineWidth = 2;
    ctx.strokeRect(px, pz, w * scale, depth * scale);
}
