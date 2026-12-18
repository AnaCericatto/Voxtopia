import type { Cell } from './state';

export type Axis = 'x' | 'y' | 'z';

/**
 * The axis along which `to` is farthest from `from`, looking only at `axes`. Null when `to` is
 * on `from` along all of them (the mouse has not gone anywhere yet). On a tie the first axis
 * in `axes` wins, so the answer never depends on rounding.
 */
export function dominantAxis(
    from: Cell,
    to: Cell,
    axes: readonly Axis[],
): Axis | null {
    let best: Axis | null = null;
    let bestDistance = 0;

    for (const axis of axes) {
        const distance = Math.abs(to[axis] - from[axis]);

        if (distance > bestDistance) {
            best = axis;
            bestDistance = distance;
        }
    }

    return best;
}

/**
 * Every cell of the straight line from `from` along `axis` as far as `to` goes on that axis,
 * both ends included. `to` only gives the distance: the other two coordinates stay those of
 * `from`, which is what makes the line straight.
 */
export function lineAlong(from: Cell, to: Cell, axis: Axis): Cell[] {
    const step = to[axis] >= from[axis] ? 1 : -1;
    const length = Math.abs(to[axis] - from[axis]);
    const cells: Cell[] = [];

    for (let i = 0; i <= length; i++) {
        cells.push({ ...from, [axis]: from[axis] + i * step });
    }

    return cells;
}
