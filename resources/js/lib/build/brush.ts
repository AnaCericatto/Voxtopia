import type { BuildSize } from '@/types';

import type { Cell } from './picking';

/** The brush box: how many cells wide (x and z) and high (y) it is. */
export type BrushSize = { width: number; height: number };

/**
 * Every cell of the brush box, from its bottom corner `corner` towards +x, +y and +z.
 * Layer by layer, then x, then z. Cells outside the grid are included: the caller
 * decides what to do with them.
 */
export function brushCells(corner: Cell, brush: BrushSize): Cell[] {
    const cells: Cell[] = [];

    for (let dy = 0; dy < brush.height; dy++) {
        for (let dx = 0; dx < brush.width; dx++) {
            for (let dz = 0; dz < brush.width; dz++) {
                cells.push({
                    x: corner.x + dx,
                    y: corner.y + dy,
                    z: corner.z + dz,
                });
            }
        }
    }

    return cells;
}

/**
 * The size of the brush box in cells, from its bottom corner `cell` towards +x, +y and
 * +z, cut where it would leave the grid.
 */
export function brushExtent(
    cell: Cell,
    width: number,
    height: number,
    size: BuildSize,
): { w: number; h: number; d: number } {
    return {
        w: Math.max(0, Math.min(width, size.w - cell.x)),
        h: Math.max(0, Math.min(height, size.h - cell.y)),
        d: Math.max(0, Math.min(width, size.d - cell.z)),
    };
}
