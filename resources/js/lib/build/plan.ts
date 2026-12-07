import type { BuildSize } from '@/types';
import { clamp } from './math';
import type { Hover } from './picking';
import { cellKey } from './state';
import type { Block } from './state';
import { isStepShown } from './steps';
import { usesBrush } from './tool';
import type { Tool } from './tool';

/**
 * The 2D plan is the build seen from above: x goes to the right and z goes down the
 * screen (the same way the 3D camera starts), and one cell is `scale` pixels wide.
 * `x` and `y` are where the corner (0, 0) of the grid is on the screen.
 */
export type PlanView = { scale: number; x: number; y: number };

/** The least and the most pixels one cell can be. */
export const MIN_SCALE = 4;
export const MAX_SCALE = 96;

/** A view that shows the whole grid, centered, with a margin around it. */
export function fitView(
    size: Pick<BuildSize, 'w' | 'd'>,
    width: number,
    height: number,
    margin = 16,
): PlanView {
    const scale = clamp(
        Math.min((width - margin * 2) / size.w, (height - margin * 2) / size.d),
        MIN_SCALE,
        MAX_SCALE,
    );

    return {
        scale,
        x: (width - size.w * scale) / 2,
        y: (height - size.d * scale) / 2,
    };
}

/** The cell under a point of the screen, or null outside the grid. */
export function cellAt(
    view: PlanView,
    size: Pick<BuildSize, 'w' | 'd'>,
    px: number,
    py: number,
): { x: number; z: number } | null {
    const x = Math.floor((px - view.x) / view.scale);
    const z = Math.floor((py - view.y) / view.scale);

    return x >= 0 && x < size.w && z >= 0 && z < size.d ? { x, z } : null;
}

/** Zooms by `factor` and keeps the point under (px, py) where it is. */
export function zoomAt(
    view: PlanView,
    factor: number,
    px: number,
    py: number,
): PlanView {
    const scale = clamp(view.scale * factor, MIN_SCALE, MAX_SCALE);
    const ratio = scale / view.scale;

    return {
        scale,
        x: px - (px - view.x) * ratio,
        y: py - (py - view.y) * ratio,
    };
}

export function panBy(view: PlanView, dx: number, dy: number): PlanView {
    return { ...view, x: view.x + dx, y: view.y + dy };
}

/**
 * What the cursor shows over a cell of the plan, like `resolveHover` does in 3D.
 * Everything happens on the current layer. The place tool can point at any cell (a
 * ghost). The tools that work on an area (remove, replace, assign step) can point at any
 * cell too (an outline), because their brush box does not need a block under the
 * mouse. Rotate and pick only point at cells that have a block (an outline).
 */
export function planHover(
    cell: { x: number; z: number } | null,
    tool: Tool,
    size: BuildSize,
    layer: number,
    blocks: Map<number, Block>,
    lastShownStep: number | null = null,
): Hover | null {
    if (cell === null) {
        return null;
    }

    const target = { x: cell.x, y: layer, z: cell.z };

    if (tool === 'place') {
        return { cell: target, mode: 'ghost' };
    }

    if (usesBrush(tool)) {
        return { cell: target, mode: 'outline' };
    }

    const block = blocks.get(cellKey(size, target.x, target.y, target.z));

    return block !== undefined && isStepShown(block.step, lastShownStep)
        ? { cell: target, mode: 'outline' }
        : null;
}

/** The blocks of the current layer and of the layer under it (drawn faded). */
export function planBlocks(
    blocks: Map<number, Block>,
    layer: number,
    lastShownStep: number | null = null,
): { current: Block[]; below: Block[] } {
    const current: Block[] = [];
    const below: Block[] = [];

    for (const block of blocks.values()) {
        if (!isStepShown(block.step, lastShownStep)) {
            continue;
        }

        if (block.y === layer) {
            current.push(block);
        } else if (block.y === layer - 1) {
            below.push(block);
        }
    }

    return { current, below };
}
