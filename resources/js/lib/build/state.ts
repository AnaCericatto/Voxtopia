import type { BuildSize, BuildStep, PieceDescriptor, Rotation } from '@/types';

/** A cell of the grid. Also used for a point or a direction, which have the same shape. */
export type Cell = { x: number; y: number; z: number };

/** One block of the build, as the editor holds it. */
export type Block = {
    x: number;
    y: number;
    z: number;
    /** Index into the build's palette. */
    piece: number;
    rotation: Rotation;
    /** Index of the step the block belongs to. */
    step: number;
};

/**
 * The build as the editor holds it. The blocks are in a Map keyed by cell, so "what is
 * in this cell?" and "remove this block" take constant time, even with 20,000 blocks.
 */
export type EditorBuild = {
    size: BuildSize;
    palette: PieceDescriptor[];
    blocks: Map<number, Block>;
    steps: BuildStep[];
};

/**
 * One number per cell: layer by layer, then row by row. Same formula as the server's
 * overlap check, and the order blocks are saved in.
 */
export function cellKey(
    size: BuildSize,
    x: number,
    y: number,
    z: number,
): number {
    return (y * size.d + z) * size.w + x;
}

/** Whether a cell is inside the build's grid. */
export function insideGrid(
    size: BuildSize,
    x: number,
    y: number,
    z: number,
): boolean {
    return x >= 0 && x < size.w && y >= 0 && y < size.h && z >= 0 && z < size.d;
}

/** The next quarter turn: 0, 1, 2, 3 and then 0 again. */
export function nextRotation(rotation: Rotation): Rotation {
    return ((rotation + 1) % 4) as Rotation;
}
