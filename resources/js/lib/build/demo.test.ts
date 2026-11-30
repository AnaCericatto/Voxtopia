import { describe, expect, it } from 'vite-plus/test';

import { makeDemoBuild } from './demo';
import { serialize } from './serialize';
import { validateBuildData } from './validate';

describe('makeDemoBuild', () => {
    const limits = {
        width: 64,
        height: 32,
        depth: 64,
        blocks: 20000,
        palette: 32,
        steps: 100,
    };

    it('has thousands of blocks', () => {
        expect(makeDemoBuild().blocks.size).toBe(5984);
    });

    it('is a valid build', () => {
        const { data } = serialize(makeDemoBuild());

        expect(validateBuildData(data, 1, limits)).toEqual([]);
    });
});
