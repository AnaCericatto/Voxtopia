import type { BuildSize } from '@/types';

import { insideGrid } from './state';
import type { Tool } from './store';

/** A cell of the grid. Also used for a point or a direction, which have the same shape. */
export type Cell = { x: number; y: number; z: number };

/** What the mouse is pointing at in the 3D view. */
export type Hit =
    | { kind: 'block'; block: Cell; normal: Cell }
    | { kind: 'floor'; point: Cell };

/** The cell under the mouse and how to draw it. */
export type Hover = {
    cell: Cell;
    /** `ghost` is a free cell a block would go to; `outline` is an existing block. */
    mode: 'ghost' | 'outline';
};

/** Rounds a face normal to the axis it points along (the cubes are never tilted). */
export function axisNormal(normal: Cell): Cell {
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);

    if (ax === 0 && ay === 0 && az === 0) {
        return { x: 0, y: 0, z: 0 };
    }

    if (ax >= ay && ax >= az) {
        return { x: normal.x > 0 ? 1 : -1, y: 0, z: 0 };
    }

    if (ay >= az) {
        return { x: 0, y: normal.y > 0 ? 1 : -1, z: 0 };
    }

    return { x: 0, y: 0, z: normal.z > 0 ? 1 : -1 };
}

/** The cell a point on the layer plane falls in. */
export function floorCell(point: Cell, layer: number): Cell {
    return { x: Math.floor(point.x), y: layer, z: Math.floor(point.z) };
}

/**
 * What the cursor should show for a hit.
 * - Place tool: a ghost in the free cell next to the face that was hit, or in the
 *   cell of the current layer when the floor was hit.
 * - Any other tool: an outline around the block that was hit; the floor is ignored.
 */
export function resolveHover(
    hit: Hit | null,
    tool: Tool,
    size: BuildSize,
    layer: number,
): Hover | null {
    if (hit === null) {
        return null;
    }

    if (tool !== 'place') {
        return hit.kind === 'block'
            ? { cell: hit.block, mode: 'outline' }
            : null;
    }

    let cell: Cell;

    if (hit.kind === 'block') {
        const normal = axisNormal(hit.normal);

        if (normal.x === 0 && normal.y === 0 && normal.z === 0) {
            return null;
        }

        cell = {
            x: hit.block.x + normal.x,
            y: hit.block.y + normal.y,
            z: hit.block.z + normal.z,
        };
    } else {
        cell = floorCell(hit.point, layer);
    }

    return insideGrid(size, cell.x, cell.y, cell.z)
        ? { cell, mode: 'ghost' }
        : null;
}

export function sameHover(a: Hover | null, b: Hover | null): boolean {
    if (a === null || b === null) {
        return a === b;
    }

    return (
        a.mode === b.mode &&
        a.cell.x === b.cell.x &&
        a.cell.y === b.cell.y &&
        a.cell.z === b.cell.z
    );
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

/** The floor grid as line segment endpoints (x1, y, z1, x2, y, z2 for each line). */
export function gridLines(width: number, depth: number): number[] {
    const points: number[] = [];

    for (let x = 0; x <= width; x++) {
        points.push(x, 0, 0, x, 0, depth);
    }

    for (let z = 0; z <= depth; z++) {
        points.push(0, 0, z, width, 0, z);
    }

    return points;
}
