import { describe, expect, it } from 'vite-plus/test';

import {
    buildCubes,
    columnsFor,
    CUBE_HEIGHT,
    CUBE_WIDTH,
    heightAt,
    pileSize,
    ROWS,
} from '../welcome-cubes';

describe('heightAt', () => {
    it('stays between 1 and 5', () => {
        for (let row = 0; row < ROWS; row++) {
            for (let col = 0; col < 200; col++) {
                const height = heightAt(row, col);

                expect(height).toBeGreaterThanOrEqual(1);
                expect(height).toBeLessThanOrEqual(5);
            }
        }
    });

    it('has valleys and peaks, not a flat wall', () => {
        const heights = new Set<number>();

        for (let col = 0; col < 100; col++) {
            heights.add(heightAt(0, col));
        }

        expect(heights).toContain(1);
        expect(heights).toContain(5);
    });
});

describe('columnsFor', () => {
    it('covers the whole width, with one column to spare', () => {
        for (const width of [320, 390, 768, 1280, 1920, 2560, 3840]) {
            expect(columnsFor(width) * CUBE_WIDTH).toBeGreaterThan(width);
        }
    });

    it('is zero until the width is known', () => {
        expect(columnsFor(0)).toBe(0);
    });
});

describe('buildCubes', () => {
    it('is empty for no columns', () => {
        expect(buildCubes(0)).toEqual([]);
        expect(pileSize(0)).toEqual({ width: 0, height: 0 });
    });

    it('makes one cube for each unit of height', () => {
        let total = 0;

        for (let row = 0; row < ROWS; row++) {
            for (let col = 0; col < 25; col++) {
                total += heightAt(row, col);
            }
        }

        expect(buildCubes(25)).toHaveLength(total);
    });

    it('gives every cube its own key', () => {
        const keys = buildCubes(40).map((cube) => cube.key);

        expect(new Set(keys).size).toBe(keys.length);
    });

    it('never leaves a cube floating: each one rests on the cube below it', () => {
        const cubes = buildCubes(30);
        const has = (row: number, col: number, level: number) =>
            cubes.some(
                (cube) =>
                    cube.row === row &&
                    cube.col === col &&
                    cube.level === level,
            );

        for (const cube of cubes) {
            if (cube.level > 0) {
                expect(has(cube.row, cube.col, cube.level - 1)).toBe(true);
            }
        }
    });

    it('lists the back rows first, and the lower cubes first in a row', () => {
        const cubes = buildCubes(30);

        for (let i = 1; i < cubes.length; i++) {
            const before = cubes[i - 1];
            const after = cubes[i];

            if (before === undefined || after === undefined) {
                throw new Error('The list has a hole in it');
            }

            expect(before.row).toBeGreaterThanOrEqual(after.row);

            if (before.row === after.row) {
                expect(before.level).toBeLessThanOrEqual(after.level);
            }
        }
    });

    it('leaves a pause between a cube and the one on top of it', () => {
        const cubes = buildCubes(30);

        for (const cube of cubes) {
            const below = cubes.find(
                (other) =>
                    other.row === cube.row &&
                    other.col === cube.col &&
                    other.level === cube.level - 1,
            );

            if (below !== undefined) {
                expect(cube.delay - below.delay).toBeGreaterThanOrEqual(300);
            }
        }
    });

    it('never uses a negative delay', () => {
        for (const cube of buildCubes(30)) {
            expect(cube.delay).toBeGreaterThanOrEqual(0);
        }
    });

    it('rains: the columns do not start in left-to-right order', () => {
        const starts = buildCubes(30)
            .filter((cube) => cube.row === 0 && cube.level === 0)
            .sort((a, b) => a.col - b.col)
            .map((cube) => cube.delay);
        const ascending = [...starts].sort((a, b) => a - b);

        expect(starts).not.toEqual(ascending);
        // And they are spread over time, not all at once.
        expect(Math.max(...starts) - Math.min(...starts)).toBeGreaterThan(1000);
    });

    it('is the same pile every time', () => {
        expect(buildCubes(30)).toEqual(buildCubes(30));
    });

    it('keeps the cubes it had when the window grows', () => {
        const small = buildCubes(20);
        const grown = buildCubes(35).filter((cube) => cube.col < 20);

        expect(grown).toEqual(small);
    });

    it('uses all seven colors', () => {
        expect(new Set(buildCubes(30).map((cube) => cube.color)).size).toBe(7);
    });

    it('shifts every second row half a cube to the side', () => {
        const front = buildCubes(5).find((c) => c.row === 0 && c.col === 0);
        const next = buildCubes(5).find((c) => c.row === 1 && c.col === 0);

        expect(front?.x).toBe(0);
        expect(next?.x).toBe(CUBE_WIDTH / 2);
    });
});

describe('pileSize', () => {
    it('holds every cube', () => {
        const columns = 30;
        const { width, height } = pileSize(columns);

        for (const cube of buildCubes(columns)) {
            expect(cube.x + CUBE_WIDTH).toBeLessThanOrEqual(width);
            expect(cube.y + CUBE_HEIGHT).toBeLessThanOrEqual(height);
        }
    });
});
