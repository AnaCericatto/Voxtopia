import { describe, expect, it } from 'vite-plus/test';

import type { BuildSize, PieceDescriptor } from '@/types';

import vectors from '../../../../tests/fixtures/build-validation.json';
import { BuildFormatError, deserialize, serialize } from './serialize';
import { cellKey } from './state';
import type { EditorBuild } from './state';

const limits = { width: 64, height: 32, depth: 64, blocks: 20000, palette: 32 };

function piece(id: string): PieceDescriptor {
    return {
        id,
        name: `Piece ${id.slice(2, 4)}`,
        kind: 'cube',
        base_color: '#FFFFFF',
        is_official: true,
    };
}

const A = '01aaaaaaaaaaaaaaaaaaaaaaaa';
const B = '01bbbbbbbbbbbbbbbbbbbbbbbb';
const C = '01cccccccccccccccccccccccc';

const steps = [
    { title: 'Walls', note: 'Start with the walls' },
    { title: 'Roof', note: null },
];

const data = {
    version: 1,
    size: { w: 4, h: 3, d: 4 },
    palette: [A, B],
    // Already in the order serialize() produces: layer, then row, then column.
    blocks: [
        [0, 0, 0, 0, 0, 0],
        [1, 0, 0, 1, 2, 0],
        [0, 0, 1, 0, 0, 0],
        [2, 1, 3, 1, 3, 1],
    ],
};

function load() {
    return deserialize(data, steps, [piece(A), piece(B)], limits);
}

describe('deserialize', () => {
    it('builds the editor state', () => {
        const build = load();

        expect(build.size).toEqual({ w: 4, h: 3, d: 4 });
        expect(build.palette.map((p) => p.id)).toEqual([A, B]);
        expect(build.steps).toEqual(steps);
        expect(build.blocks.size).toBe(4);
        expect(build.blocks.get(cellKey(build.size, 2, 1, 3))).toEqual({
            x: 2,
            y: 1,
            z: 3,
            piece: 1,
            rotation: 3,
            step: 1,
        });
    });

    it('rejects an unknown version', () => {
        const error = captureError(() =>
            deserialize(
                { ...data, version: 2 },
                steps,
                [piece(A), piece(B)],
                limits,
            ),
        );

        expect(error).toBeInstanceOf(BuildFormatError);
        expect(error?.violations).toEqual([{ code: 'version_unsupported' }]);
    });

    it('rejects broken blocks and says which one', () => {
        const broken = {
            ...data,
            blocks: [
                [0, 0, 0, 0, 0, 0],
                [9, 0, 0, 0, 0, 0],
            ],
        };

        const error = captureError(() =>
            deserialize(broken, steps, [piece(A), piece(B)], limits),
        );

        expect(error?.violations).toEqual([
            { code: 'block_out_of_bounds', index: 1 },
        ]);
    });

    it('rejects a build without steps', () => {
        expect(() =>
            deserialize(data, [], [piece(A), piece(B)], limits),
        ).toThrow(BuildFormatError);
    });

    it('rejects pieces that do not match the palette', () => {
        expect(() =>
            deserialize(data, steps, [piece(B), piece(A)], limits),
        ).toThrow(BuildFormatError);
        expect(() => deserialize(data, steps, [piece(A)], limits)).toThrow(
            BuildFormatError,
        );
    });
});

describe('serialize', () => {
    it('gives back the data it was loaded from', () => {
        const saved = serialize(load());

        expect(saved.data).toEqual(data);
        expect(saved.steps).toEqual(steps);
    });

    it('writes the blocks in a fixed order, whatever order they were added in', () => {
        const build = load();
        const shuffled = [...build.blocks.entries()].reverse();
        build.blocks = new Map(shuffled);

        expect(serialize(build).data.blocks).toEqual(data.blocks);
    });

    it('does not share anything with the editor state', () => {
        const build = load();
        const saved = serialize(build);

        saved.data.blocks[0][0] = 3;
        saved.data.size.w = 9;
        saved.steps[0].title = 'Changed';

        expect(build.blocks.get(cellKey(build.size, 0, 0, 0))?.x).toBe(0);
        expect(build.size.w).toBe(4);
        expect(build.steps[0].title).toBe('Walls');
    });

    it('round-trips an empty build', () => {
        const empty = {
            version: 1,
            size: { w: 1, h: 1, d: 1 },
            palette: [],
            blocks: [],
        };

        const build = deserialize(empty, [steps[0]], [], limits);

        expect(serialize(build).data).toEqual(empty);
    });
});

describe('unused pieces', () => {
    it('are left out of the palette, and the blocks point at the new numbers', () => {
        const build: EditorBuild = {
            size: { w: 4, h: 4, d: 4 },
            palette: [piece(A), piece(B), piece(C)],
            blocks: new Map([
                [0, { x: 0, y: 0, z: 0, piece: 2, rotation: 0, step: 0 }],
                [1, { x: 1, y: 0, z: 0, piece: 2, rotation: 1, step: 0 }],
            ]),
            steps: [{ title: 'Step 1', note: null }],
        };

        const saved = serialize(build);

        expect(saved.data.palette).toEqual([C]);
        expect(saved.data.blocks.map((block) => block[3])).toEqual([0, 0]);
    });

    it('leave an empty palette for a build without blocks', () => {
        const build: EditorBuild = {
            size: { w: 4, h: 4, d: 4 },
            palette: [piece(A)],
            blocks: new Map(),
            steps: [{ title: 'Step 1', note: null }],
        };

        expect(serialize(build).data.palette).toEqual([]);
    });
});

describe('round trip over the shared vectors', () => {
    type Vector = {
        name: string;
        steps: number;
        data: unknown;
        expect: unknown;
    };
    const valid = (vectors.cases as unknown as Vector[]).filter(
        (testCase) => testCase.expect === 'valid',
    );

    it.each(valid)('$name', (testCase) => {
        const source = testCase.data as {
            size: BuildSize;
            palette: string[];
            blocks: number[][];
        };
        const stepList = Array.from({ length: testCase.steps }, (_, i) => ({
            title: `Step ${i + 1}`,
            note: null,
        }));
        const used = [...new Set(source.blocks.map((block) => block[3]))].sort(
            (a, b) => a - b,
        );

        const build: EditorBuild = deserialize(
            source,
            stepList,
            source.palette.map(piece),
            limits,
        );
        const saved = serialize(build);

        const sorted = [...source.blocks].sort(
            (a, b) =>
                cellKey(source.size, a[0], a[1], a[2]) -
                cellKey(source.size, b[0], b[1], b[2]),
        );

        expect(saved.data.blocks).toEqual(
            sorted.map((block) => [
                block[0],
                block[1],
                block[2],
                used.indexOf(block[3] as number),
                block[4],
                block[5],
            ]),
        );
        expect(saved.data.palette).toEqual(
            used.map((index) => source.palette[index]),
        );
    });
});

function captureError(run: () => unknown): BuildFormatError | undefined {
    try {
        run();
    } catch (error) {
        return error instanceof BuildFormatError ? error : undefined;
    }

    return undefined;
}
