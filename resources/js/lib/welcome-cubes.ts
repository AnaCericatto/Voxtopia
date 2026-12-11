/**
 * The cubes that fall like rain and stack along the bottom of the welcome page. This file only
 * works out where each cube goes and when it lands. It draws nothing (see
 * components/falling-cubes.tsx), so it is easy to test.
 *
 * The pile is a front-facing isometric skyline: a few rows of columns, the front row at the
 * bottom of the screen and the others behind it, each one a little higher and shifted half a
 * cube to the side. It covers any width: ask for as many columns as the window needs.
 *
 * Nothing here uses Math.random(). Every height and every start time comes from a "hash" of
 * the cube's place, so the same cube always gets the same values. That keeps the server and
 * the browser in agreement, and when the window grows, the cubes that were already there stay
 * exactly as they were and only new ones are added at the sides.
 */

export type CubeColor =
    | 'orange'
    | 'blue'
    | 'yellow'
    | 'purple'
    | 'green'
    | 'pink'
    | 'lime';

export type Cube = {
    key: string;
    /** 0 is the front row; higher numbers are further back. */
    row: number;
    col: number;
    /** 0 is the bottom of the column. */
    level: number;
    /** Pixels from the left edge of the pile. */
    x: number;
    /** Pixels from the bottom of the pile. */
    y: number;
    color: CubeColor;
    /** Milliseconds to wait before the cube starts to fall. */
    delay: number;
};

export const CUBE_WIDTH = 48;
export const CUBE_HEIGHT = 52;
/** How many rows the pile has: the front one and two behind it. */
export const ROWS = 3;
/** How far one level lifts a cube (the length of a cube's vertical edge). */
const LEVEL_STEP = 26;
/** How much higher on the screen each row further back sits. */
const ROW_STEP = 13;
/** Rows further back at an odd position are shifted half a cube to the right. */
const ROW_SHIFT = CUBE_WIDTH / 2;

/** The tallest a column can be. */
const MAX_LEVELS = 5;
/** The first cube of each column starts to fall at a random time within this many ms. */
const RAIN_SPREAD = 2000;
/** The next cube of a column waits at least this long after the one under it... */
const MIN_GAP = 300;
/** ...and at most this much longer. */
const GAP_SPREAD = 350;

const COLORS: CubeColor[] = [
    'orange',
    'blue',
    'yellow',
    'purple',
    'green',
    'pink',
    'lime',
];

/** A number from 0 up to (not including) 1 that depends only on the three numbers given. */
function hash(a: number, b: number, c: number): number {
    let h =
        Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^
        Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^
        Math.imul(c + 0x165667b1, 0x27d4eb2f);

    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h ^= h >>> 15;

    return (h >>> 0) / 4294967296;
}

/** Smooth random hills: random values every few columns, blended between them. */
function hills(position: number, row: number): number {
    const left = Math.floor(position);
    const t = position - left;
    const ease = t * t * (3 - 2 * t);

    return hash(left, row, 7) * (1 - ease) + hash(left + 1, row, 7) * ease;
}

/** How many cubes are stacked in the column at this row and place, from 1 up to MAX_LEVELS. */
export function heightAt(row: number, col: number): number {
    const mixed =
        0.75 * hills(col / 3 + row * 11, row) + 0.25 * hash(col, row, 3);
    // Pushes the values away from the middle, so there are real valleys and real peaks.
    const raw = Math.min(1, Math.max(0, (mixed - 0.5) * 1.3 + 0.5));

    return 1 + Math.floor(raw * MAX_LEVELS * 0.999);
}

/**
 * Every cube of a pile this many columns wide, in the order they must be drawn: the rows at
 * the back first, and in each row the lower cubes first, so a cube in front always covers
 * the ones behind it.
 *
 * Like rain: every column starts at its own random time, and a cube only starts after the
 * one under it, so nothing lands in mid-air.
 */
export function buildCubes(columns: number): Cube[] {
    const cubes: Cube[] = [];

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < columns; col++) {
            let delay = Math.round(hash(col, row, 100) * RAIN_SPREAD);

            for (let level = 0; level < heightAt(row, col); level++) {
                cubes.push({
                    key: `${row}-${col}-${level}`,
                    row,
                    col,
                    level,
                    x: col * CUBE_WIDTH + (row % 2) * ROW_SHIFT,
                    y: row * ROW_STEP + level * LEVEL_STEP,
                    color:
                        COLORS[(col * 2 + row * 3 + level) % COLORS.length] ??
                        'orange',
                    delay,
                });

                delay +=
                    MIN_GAP + Math.round(hash(col, row, level) * GAP_SPREAD);
            }
        }
    }

    return cubes.sort(
        (a, b) => b.row - a.row || a.level - b.level || a.col - b.col,
    );
}

/** How many columns are needed to cover a width in pixels, with one to spare at the edge. */
export function columnsFor(width: number): number {
    return width > 0 ? Math.ceil(width / CUBE_WIDTH) + 1 : 0;
}

/** The size in pixels of the box that holds a pile this many columns wide. */
export function pileSize(columns: number): { width: number; height: number } {
    let tallest = 0;

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < columns; col++) {
            tallest = Math.max(tallest, heightAt(row, col));
        }
    }

    return {
        width: columns > 0 ? columns * CUBE_WIDTH + ROW_SHIFT : 0,
        height:
            tallest === 0
                ? 0
                : CUBE_HEIGHT +
                  (tallest - 1) * LEVEL_STEP +
                  (ROWS - 1) * ROW_STEP,
    };
}
