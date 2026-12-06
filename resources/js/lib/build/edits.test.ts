import { describe, expect, it } from 'vite-plus/test';

import {
    planAssign,
    planPlace,
    planRemove,
    planReplace,
    planRotate,
    shownBlockAt,
} from './edits';
import type { Block, EditorBuild } from './state';
import { cellKey } from './state';
import { piece } from './test-helpers';

const size = { w: 4, h: 3, d: 4 };
const one = { width: 1, height: 1 };
const all = () => true;

function buildWith(...blocks: Block[]): EditorBuild {
    return {
        size,
        palette: [piece(1), piece(2)],
        blocks: new Map(
            blocks.map((block) => [
                cellKey(size, block.x, block.y, block.z),
                block,
            ]),
        ),
        steps: [
            { title: 'Step 1', note: null },
            { title: 'Step 2', note: null },
        ],
    };
}

const at = (
    x: number,
    y: number,
    z: number,
    extra: Partial<Block> = {},
): Block => ({ x, y, z, piece: 0, rotation: 0, step: 0, ...extra });

const placement = { piece: 1, rotation: 2 as const, step: 1 };

describe('planPlace', () => {
    it('places one block in a free cell, with the piece, rotation and step', () => {
        const { changes, result } = planPlace(
            buildWith(),
            { x: 1, y: 0, z: 2 },
            one,
            placement,
            100,
        );

        expect(result).toEqual({
            placed: 1,
            skippedOccupied: 0,
            skippedOutside: 0,
            skippedLimit: 0,
        });
        expect(changes).toEqual([
            {
                key: cellKey(size, 1, 0, 2),
                before: undefined,
                after: { x: 1, y: 0, z: 2, ...placement },
            },
        ]);
    });

    it('does nothing without a piece it may place', () => {
        const { changes, result } = planPlace(
            buildWith(),
            { x: 0, y: 0, z: 0 },
            one,
            null,
            100,
        );

        expect(changes).toEqual([]);
        expect(result.placed).toBe(0);
    });

    it('counts the cells it skips, and why', () => {
        const build = buildWith(at(1, 0, 0));
        const { changes, result } = planPlace(
            build,
            { x: 0, y: 0, z: 0 },
            { width: 2, height: 1 },
            placement,
            100,
        );

        // The brush covers (0,0,0) (0,0,1) (1,0,0) (1,0,1); (1,0,0) is taken.
        expect(changes).toHaveLength(3);
        expect(result.skippedOccupied).toBe(1);

        const edge = planPlace(
            build,
            { x: 3, y: 0, z: 3 },
            { width: 2, height: 1 },
            placement,
            100,
        );

        expect(edge.result.placed).toBe(1);
        expect(edge.result.skippedOutside).toBe(3);
    });

    it('stops at the block limit', () => {
        const { result } = planPlace(
            buildWith(at(0, 0, 0)),
            { x: 1, y: 0, z: 0 },
            { width: 2, height: 1 },
            placement,
            3,
        );

        expect(result.placed).toBe(2);
        expect(result.skippedLimit).toBe(2);
    });

    it('does not change the build', () => {
        const build = buildWith();

        planPlace(build, { x: 0, y: 0, z: 0 }, one, placement, 100);

        expect(build.blocks.size).toBe(0);
    });
});

describe('planRemove', () => {
    it('removes the blocks in the brush box and ignores the empty cells', () => {
        const build = buildWith(at(0, 0, 0), at(1, 0, 0));
        const { changes, result } = planRemove(
            build,
            { x: 0, y: 0, z: 0 },
            { width: 3, height: 1 },
            all,
        );

        expect(result).toEqual({ removed: 2 });
        expect(changes.every((change) => change.after === undefined)).toBe(
            true,
        );
    });

    it('leaves the blocks that are not shown', () => {
        const build = buildWith(at(0, 0, 0, { step: 1 }));
        const { result } = planRemove(
            build,
            { x: 0, y: 0, z: 0 },
            one,
            (block) => block.step === 0,
        );

        expect(result.removed).toBe(0);
    });
});

describe('planReplace', () => {
    it('changes only the piece', () => {
        const build = buildWith(at(0, 0, 0, { rotation: 3, step: 1 }));
        const { changes, result } = planReplace(
            build,
            { x: 0, y: 0, z: 0 },
            one,
            all,
            1,
        );

        expect(result).toEqual({ replaced: 1, unchanged: 0 });
        expect(changes[0]?.after).toEqual(
            at(0, 0, 0, { piece: 1, rotation: 3, step: 1 }),
        );
    });

    it('counts the blocks that already have the piece', () => {
        const build = buildWith(at(0, 0, 0, { piece: 1 }));
        const { changes, result } = planReplace(
            build,
            { x: 0, y: 0, z: 0 },
            one,
            all,
            1,
        );

        expect(changes).toEqual([]);
        expect(result).toEqual({ replaced: 0, unchanged: 1 });
    });

    it('does nothing without a piece it may use', () => {
        const { changes } = planReplace(
            buildWith(at(0, 0, 0)),
            { x: 0, y: 0, z: 0 },
            one,
            all,
            null,
        );

        expect(changes).toEqual([]);
    });
});

describe('planAssign', () => {
    it('moves the blocks to the step, and counts those already in it', () => {
        const build = buildWith(at(0, 0, 0), at(1, 0, 0, { step: 1 }));
        const { changes, result } = planAssign(
            build,
            { x: 0, y: 0, z: 0 },
            { width: 2, height: 1 },
            all,
            1,
        );

        expect(result).toEqual({ assigned: 1, unchanged: 1 });
        expect(changes[0]?.after?.step).toBe(1);
    });
});

describe('planRotate', () => {
    it('turns a block a quarter', () => {
        const changes = planRotate(
            buildWith(at(1, 0, 1, { rotation: 3 })),
            { x: 1, y: 0, z: 1 },
            all,
        );

        expect(changes).toHaveLength(1);
        expect(changes[0]?.after?.rotation).toBe(0);
    });

    it('does nothing for an empty cell, a cell outside the grid or a hidden block', () => {
        const build = buildWith(at(1, 0, 1, { step: 1 }));

        expect(planRotate(build, { x: 0, y: 0, z: 0 }, all)).toEqual([]);
        expect(planRotate(build, { x: 9, y: 0, z: 0 }, all)).toEqual([]);
        expect(
            planRotate(
                build,
                { x: 1, y: 0, z: 1 },
                (block) => block.step === 0,
            ),
        ).toEqual([]);
    });
});

describe('shownBlockAt', () => {
    it('finds the block of a cell', () => {
        const block = at(2, 1, 3);

        expect(
            shownBlockAt(buildWith(block), { x: 2, y: 1, z: 3 }, all),
        ).toEqual({ key: cellKey(size, 2, 1, 3), block });
    });
});
