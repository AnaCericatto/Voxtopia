import { describe, expect, it } from 'vite-plus/test';

import type { BuildDataError } from '@/types';

import vectors from '../../../../../tests/fixtures/build-validation.json';
import { validateBuildData } from '../validate';

type VectorCase = {
    name: string;
    steps: number;
    data: unknown;
    expect: 'valid' | { code: BuildDataError; index?: number }[];
};

// The same limits as config/builds.php.
const limits = { width: 64, height: 32, depth: 64, blocks: 20000, palette: 32 };

const PIECE = '01aaaaaaaaaaaaaaaaaaaaaaaa';

function dataWith(blocks: unknown[], w = 64, h = 32, d = 64) {
    return {
        version: 1,
        size: { w, h, d },
        palette: [PIECE],
        blocks,
    };
}

describe('the shared vectors', () => {
    const cases = vectors.cases as unknown as VectorCase[];

    // The PHP side runs the very same file, so the two validators cannot drift apart.
    it.each(cases)('$name', (testCase) => {
        const violations = validateBuildData(
            testCase.data,
            testCase.steps,
            limits,
        );

        expect(violations).toEqual(
            testCase.expect === 'valid' ? [] : testCase.expect,
        );
    });
});

describe('limits that are built in code', () => {
    it('accepts the maximum number of blocks', () => {
        const blocks: number[][] = [];

        for (let i = 0; i < limits.blocks; i++) {
            blocks.push([
                i % 64,
                Math.floor(i / 4096),
                Math.floor(i / 64) % 64,
                0,
                0,
                0,
            ]);
        }

        expect(validateBuildData(dataWith(blocks), 1, limits)).toEqual([]);
    });

    it('rejects one block more than the limit', () => {
        const blocks = Array.from({ length: limits.blocks + 1 }, () => [
            0, 0, 0, 0, 0, 0,
        ]);

        expect(validateBuildData(dataWith(blocks), 1, limits)).toEqual([
            { code: 'too_many_blocks' },
        ]);
    });

    it('accepts a palette of 32 pieces and rejects 33', () => {
        const ids = (count: number) =>
            Array.from(
                { length: count },
                (_, i) => `01${i.toString(16).padStart(24, '0')}`,
            );
        const withPalette = (palette: string[]) => ({
            version: 1,
            size: { w: 4, h: 3, d: 4 },
            palette,
            blocks: [],
        });

        expect(validateBuildData(withPalette(ids(32)), 1, limits)).toEqual([]);
        expect(validateBuildData(withPalette(ids(33)), 1, limits)).toEqual([
            { code: 'palette_invalid' },
        ]);
    });

    it('reports at most 10 problems by default', () => {
        const blocks = Array.from({ length: 12 }, () => [99, 0, 0, 0, 0, 0]);

        const violations = validateBuildData(dataWith(blocks), 1, limits);

        expect(violations).toHaveLength(10);
        expect(violations[9]).toEqual({
            code: 'block_out_of_bounds',
            index: 9,
        });
    });

    it('reports at most the number of problems it is given', () => {
        const blocks = Array.from({ length: 12 }, () => [99, 0, 0, 0, 0, 0]);

        const violations = validateBuildData(dataWith(blocks), 1, limits, 3);

        expect(violations).toHaveLength(3);
        expect(violations[2]).toEqual({
            code: 'block_out_of_bounds',
            index: 2,
        });
    });

    it('reads the grid limits from its argument', () => {
        const small = { ...limits, width: 8 };

        expect(validateBuildData(dataWith([], 9), 1, small)).toEqual([
            { code: 'size_invalid' },
        ]);
    });
});
