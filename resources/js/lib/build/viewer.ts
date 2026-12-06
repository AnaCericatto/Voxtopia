import { hasCommandKey } from './keys';
import type { KeyInput } from './keys';
import { clamp } from './math';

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
