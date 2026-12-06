import type { BuildSize, PieceDescriptor } from '@/types';
import { hasCommandKey } from './keys';
import type { KeyInput } from './keys';
import { clamp } from './math';
import type { Block } from './state';

/**
 * Where the viewer is. Position 0 is the finished build ("All"), and position 1 to n are
 * the steps 1 to n. Steps are numbered from 0 in the build data, so position p shows
 * step p - 1.
 */
export type ViewerPosition = number;

/** Keeps a position inside the list, so a bad value never points at a missing step. */
export function clampPosition(
    position: ViewerPosition,
    stepCount: number,
): ViewerPosition {
    return clamp(Math.trunc(position), 0, stepCount);
}

export function nextPosition(
    position: ViewerPosition,
    stepCount: number,
): ViewerPosition {
    return clampPosition(position + 1, stepCount);
}

export function previousPosition(
    position: ViewerPosition,
    stepCount: number,
): ViewerPosition {
    return clampPosition(position - 1, stepCount);
}

export function isLastPosition(
    position: ViewerPosition,
    stepCount: number,
): boolean {
    return position >= stepCount;
}

/**
 * The step a position shows, counted from 0 like the build data, or null for the
 * finished build. The views draw the steps up to this one, and draw the earlier ones
 * darker so the blocks of this step stand out.
 */
export function stepAtPosition(position: ViewerPosition): number | null {
    return position <= 0 ? null : position - 1;
}

/** Left and right arrows go to the previous and the next position. */
export function viewerKey(input: KeyInput): 'previous' | 'next' | null {
    // Ctrl + arrow, Alt + arrow (browser back) and the like belong to the browser.
    if (hasCommandKey(input) || input.altKey || input.shiftKey) {
        return null;
    }

    switch (input.key) {
        case 'ArrowLeft':
            return 'previous';
        case 'ArrowRight':
            return 'next';
        default:
            return null;
    }
}

export type Need = {
    piece: PieceDescriptor;
    count: number;
};

/**
 * What it takes to build one step: how many blocks of each piece the step adds, the most
 * used first. Pieces the step does not use are left out.
 */
export function needsForStep(
    blocks: Map<number, Block>,
    palette: PieceDescriptor[],
    step: number,
): Need[] {
    const counts = new Map<number, number>();

    for (const block of blocks.values()) {
        if (block.step === step) {
            counts.set(block.piece, (counts.get(block.piece) ?? 0) + 1);
        }
    }

    const needs: Need[] = [];

    for (const [index, count] of counts) {
        const piece = palette[index];

        if (piece !== undefined) {
            needs.push({ piece, count });
        }
    }

    return needs.sort(
        (a, b) => b.count - a.count || a.piece.name.localeCompare(b.piece.name),
    );
}

/** A list of pieces with a count, the most used first (the whole build's materials). */
export function sortByCount(pieces: PieceDescriptor[]): PieceDescriptor[] {
    return [...pieces].sort(
        (a, b) =>
            (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name),
    );
}

type CameraFrame = {
    /** What the camera looks at. */
    target: [number, number, number];
    /** Where the camera starts. */
    position: [number, number, number];
    /** The farthest the camera may go. */
    maxDistance: number;
};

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
    // The box around the blocks. A block fills its cell, so its far edge is one more.
    let minX = size.w;
    let minY = size.h;
    let minZ = size.d;
    let maxX = 0;
    let maxY = 0;
    let maxZ = 0;

    for (const block of blocks.values()) {
        minX = Math.min(minX, block.x);
        minY = Math.min(minY, block.y);
        minZ = Math.min(minZ, block.z);
        maxX = Math.max(maxX, block.x + 1);
        maxY = Math.max(maxY, block.y + 1);
        maxZ = Math.max(maxZ, block.z + 1);
    }

    if (blocks.size === 0) {
        minX = 0;
        minY = 0;
        minZ = 0;
        maxX = size.w;
        maxY = size.h;
        maxZ = size.d;
    }

    const width = maxX - minX;
    const height = maxY - minY;
    const depth = maxZ - minZ;

    const target: [number, number, number] = [
        minX + width / 2,
        minY + height / 2,
        minZ + depth / 2,
    ];

    // Half the diagonal is the radius of a ball that holds the build.
    const radius = Math.hypot(width, height, depth) / 2;
    const distance = Math.max(radius * 2.6, 8);

    return {
        target,
        // From the front and a bit above, like the editor's first view.
        position: [
            target[0] + distance * 0.6,
            target[1] + distance * 0.55,
            target[2] + distance * 0.8,
        ],
        maxDistance: Math.max(distance * 4, size.w + size.d + 100),
    };
}
