import type { BuildSize } from '@/types';

import type { Block } from './state';

type Point = [number, number, number];

type CameraFrame = {
    /** What the camera looks at. */
    target: Point;
    /** Where the camera starts. */
    position: Point;
    /** The farthest the camera may go. */
    maxDistance: number;
};

/** The camera starts this many radii away (the radius of a ball that holds the build). */
const DISTANCE_PER_RADIUS = 2.6;

/** The camera never starts closer than this, even for a single block. */
const MIN_DISTANCE = 8;

/** From the front and a bit above, like the editor's first view: right, up, front. */
const VIEW_DIRECTION: Point = [0.6, 0.55, 0.8];

/** The farthest the camera may go: some start distances, or the grid plus a margin. */
const MAX_DISTANCE_FACTOR = 4;
const MAX_DISTANCE_MARGIN = 100;

/**
 * The box around the blocks, in cells. A block fills its cell, so its far edge is one
 * more. Without blocks it is the whole grid.
 */
function boundsOf(
    blocks: Map<number, Block>,
    size: BuildSize,
): { min: Point; max: Point } {
    if (blocks.size === 0) {
        return { min: [0, 0, 0], max: [size.w, size.h, size.d] };
    }

    const min: Point = [size.w, size.h, size.d];
    const max: Point = [0, 0, 0];

    for (const block of blocks.values()) {
        min[0] = Math.min(min[0], block.x);
        min[1] = Math.min(min[1], block.y);
        min[2] = Math.min(min[2], block.z);
        max[0] = Math.max(max[0], block.x + 1);
        max[1] = Math.max(max[1], block.y + 1);
        max[2] = Math.max(max[2], block.z + 1);
    }

    return { min, max };
}

/**
 * Where to put the camera so the whole build is in view. A small build in a big grid
 * would be a speck if the camera looked at the middle of the grid, so this looks at the
 * middle of the blocks instead. An empty build falls back to the middle of the grid.
 * Every step uses the same frame, so the camera does not jump while you step.
 */
export function frameBlocks(
    size: BuildSize,
    blocks: Map<number, Block>,
): CameraFrame {
    const { min, max } = boundsOf(blocks, size);

    const width = max[0] - min[0];
    const height = max[1] - min[1];
    const depth = max[2] - min[2];

    const target: Point = [
        min[0] + width / 2,
        min[1] + height / 2,
        min[2] + depth / 2,
    ];

    // Half the diagonal is the radius of a ball that holds the build.
    const radius = Math.hypot(width, height, depth) / 2;
    const distance = Math.max(radius * DISTANCE_PER_RADIUS, MIN_DISTANCE);

    return {
        target,
        position: [
            target[0] + distance * VIEW_DIRECTION[0],
            target[1] + distance * VIEW_DIRECTION[1],
            target[2] + distance * VIEW_DIRECTION[2],
        ],
        maxDistance: Math.max(
            distance * MAX_DISTANCE_FACTOR,
            size.w + size.d + MAX_DISTANCE_MARGIN,
        ),
    };
}
