import { describe, expect, it } from 'vite-plus/test';

import type { BlockTuple, Rotation } from '@/types';

import vectors from '../../../../../tests/fixtures/build-validation.json';
import { deserialize, serialize } from '../serialize';
import { cellKey } from '../state';
import type { EditorBuild } from '../state';
import { createEditorStore } from '../store';
import { makeStore, must, piece } from './test-helpers';
import { validateBuildData } from '../validate';

/** A small, repeatable random number generator, so a failing run can be repeated. */
function seeded(seed: number) {
    let state = seed;

    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('the store never produces invalid data', () => {
    // Small limits, so the random actions often hit them.
    const limits = {
        width: 8,
        height: 6,
        depth: 8,
        blocks: 25,
        palette: 4,
        steps: 4,
    };

    it.each([1, 2, 3, 4, 5, 6, 7, 8])('random actions, seed %i', (seed) => {
        const random = seeded(seed);
        const int = (max: number) => Math.floor(random() * max);
        const store = makeStore({
            size: { w: 6, h: 5, d: 6 },
            limits,
        });
        const { getState } = store;

        for (let i = 0; i < 400; i++) {
            const x = int(8) - 1; // sometimes outside the grid
            const y = int(7) - 1;
            const z = int(8) - 1;

            switch (int(16)) {
                case 0:
                case 1:
                case 2:
                case 3:
                    getState().place(x, y, z);
                    break;
                case 4:
                case 5:
                    getState().remove(x, y, z);
                    break;
                case 6:
                    getState().rotateAt(x, y, z);
                    break;
                case 7:
                    getState().selectPiece(piece(int(6)));
                    break;
                case 8:
                    getState().setBrushHeight(int(7));
                    break;
                case 9:
                    getState().setRotation(int(4) as Rotation);
                    break;
                case 10:
                    getState().addStep();
                    break;
                case 11:
                    getState().deleteStep(int(5));
                    break;
                case 12:
                    getState().setCurrentStep(int(5));
                    break;
                case 13:
                    getState().setBrushHeight(int(5));
                    break;
                case 14:
                    getState().setBrushWidth(int(5));
                    break;
                case 15:
                    getState().replace(x, y, z);
                    break;
                default:
                    if (random() < 0.5) {
                        getState().undo();
                    } else {
                        getState().redo();
                    }
            }

            const { data, steps } = getState().toPayload();
            const violations = validateBuildData(data, steps.length, limits);

            expect(violations).toEqual([]);
            expect(data.blocks.length).toBeLessThanOrEqual(limits.blocks);
        }
    });
});

describe('undo and redo', () => {
    it.each([11, 12, 13, 14])(
        'go all the way back and forth, seed %i',
        (seed) => {
            const random = seeded(seed);
            const int = (max: number) => Math.floor(random() * max);
            const store = makeStore({ historyLimit: 1000 });
            const { getState } = store;
            getState().setBrushHeight(2);

            for (let i = 0; i < 80; i++) {
                const x = int(6);
                const y = int(5);
                const z = int(6);

                switch (int(3)) {
                    case 0:
                        getState().place(x, y, z);
                        break;
                    case 1:
                        getState().remove(x, y, z);
                        break;
                    default:
                        getState().rotateAt(x, y, z);
                }
            }

            const final = serialize(getState().build).data.blocks;

            while (getState().undo()) {
                // keep going back
            }
            expect(getState().build.blocks.size).toBe(0);

            while (getState().redo()) {
                // and forth again
            }
            expect(serialize(getState().build).data.blocks).toEqual(final);
        },
    );
});

describe('the shared vectors', () => {
    type Vector = {
        name: string;
        steps: number;
        data: unknown;
        expect: unknown;
    };
    const valid = (vectors.cases as unknown as Vector[]).filter(
        (testCase) => testCase.expect === 'valid',
    );
    const limits = {
        width: 64,
        height: 32,
        depth: 64,
        blocks: 20000,
        palette: 32,
        steps: 100,
    };

    type Source = {
        size: { w: number; h: number; d: number };
        palette: string[];
        blocks: BlockTuple[];
    };

    function descriptors(ids: string[]) {
        return ids.map((id) => ({ ...piece(0), id }));
    }

    it.each(valid)(
        'rebuilding with the actions gives the same build: $name',
        (testCase) => {
            const source = testCase.data as Source;

            // Start from an empty build of the same size, then do what a person would do.
            const empty: EditorBuild = {
                size: source.size,
                palette: [],
                blocks: new Map(),
                steps: [{ title: 'Step 1', note: null }],
            };
            const store = createEditorStore({
                title: 'Vector',
                build: empty,
                limits,
            });
            const state = store.getState;

            for (const descriptor of descriptors(source.palette)) {
                state().selectPiece(descriptor);
            }
            for (let i = 1; i < testCase.steps; i++) {
                state().addStep();
            }

            const pieces = descriptors(source.palette);

            for (const [
                x,
                y,
                z,
                paletteIndex,
                rotation,
                step,
            ] of source.blocks) {
                state().setCurrentStep(step);
                state().setRotation(rotation as Rotation);
                state().selectPiece(must(pieces[paletteIndex], 'piece'));
                expect(state().place(x, y, z).placed).toBe(1);
            }

            const rebuilt = state().toPayload().data;

            const sorted = [...source.blocks].sort(
                (a, b) =>
                    cellKey(source.size, a[0], a[1], a[2]) -
                    cellKey(source.size, b[0], b[1], b[2]),
            );

            const used = [
                ...new Set(source.blocks.map((block) => block[3])),
            ].sort((a, b) => a - b);

            expect(rebuilt.blocks).toEqual(
                sorted.map((block) => [
                    block[0],
                    block[1],
                    block[2],
                    used.indexOf(block[3]),
                    block[4],
                    block[5],
                ]),
            );
            expect(rebuilt.palette).toEqual(
                used.map((index) => source.palette[index]),
            );
            expect(validateBuildData(rebuilt, testCase.steps, limits)).toEqual(
                [],
            );
        },
    );

    it.each(valid)(
        'loading into the store and saving gives the same data: $name',
        (testCase) => {
            const source = testCase.data as Source;
            const stepList = Array.from({ length: testCase.steps }, (_, i) => ({
                title: `Step ${i + 1}`,
                note: null,
            }));

            const build = deserialize(
                source,
                stepList,
                descriptors(source.palette),
                limits,
            );
            const store = createEditorStore({ title: 'Vector', build, limits });

            expect(
                validateBuildData(
                    store.getState().toPayload().data,
                    testCase.steps,
                    limits,
                ),
            ).toEqual([]);
        },
    );
});
