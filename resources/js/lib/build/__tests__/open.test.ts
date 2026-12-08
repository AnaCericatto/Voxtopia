import { describe, expect, it } from 'vite-plus/test';

import vectors from '../../../../../tests/fixtures/build-validation.json';
import { openBuild } from '../open';
import { BuildFormatError } from '../serialize';
import { piece } from './test-helpers';
import type { BuildData } from '@/types';

const limits = {
    width: 64,
    height: 32,
    depth: 64,
    blocks: 20000,
    palette: 32,
    steps: 100,
};

const palette = [piece(1), piece(2)];

const data: BuildData = {
    version: 1,
    size: { w: 4, h: 3, d: 4 },
    palette: palette.map((p) => p.id),
    blocks: [
        [0, 0, 0, 0, 0, 0],
        [1, 0, 0, 1, 2, 1],
    ],
};

const steps = [
    { title: 'Base', note: null },
    { title: 'Walls', note: 'Use the dark ones' },
];

describe('openBuild', () => {
    it('opens a saved build, clean and ready to edit', () => {
        const store = openBuild(
            { title: 'House', data, steps },
            palette,
            limits,
        );
        const state = store.getState();

        expect(state.title).toBe('House');
        expect(state.dirty).toBe(false);
        expect(state.canUndo).toBe(false);
        expect(state.build.blocks.size).toBe(2);
        expect(state.build.steps).toEqual(steps);
        expect(state.selectedPiece).toBe(0);
    });

    it('gives back the same data when it is saved without changes', () => {
        const store = openBuild(
            { title: 'House', data, steps },
            palette,
            limits,
        );

        expect(store.getState().toPayload()).toEqual({
            title: 'House',
            data,
            steps,
        });
    });

    it('refuses data the server would refuse', () => {
        const broken = { ...data, blocks: [[9, 0, 0, 0, 0, 0]] } as BuildData;

        expect(() =>
            openBuild({ title: 'x', data: broken, steps }, palette, limits),
        ).toThrow(BuildFormatError);
    });

    it('refuses a palette that does not match the data', () => {
        expect(() =>
            openBuild(
                { title: 'x', data, steps },
                [piece(1), piece(3)],
                limits,
            ),
        ).toThrow(BuildFormatError);
    });

    it('opens every valid shared vector', () => {
        const valid = (
            vectors.cases as unknown as {
                expect: string;
                steps: number;
                data: BuildData;
            }[]
        ).filter((testCase) => testCase.expect === 'valid');

        for (const testCase of valid) {
            const vectorSteps = Array.from(
                { length: testCase.steps },
                (_, i) => ({ title: `Step ${i + 1}`, note: null }),
            );
            const vectorPalette = testCase.data.palette.map((id) => ({
                ...piece(0),
                id,
            }));

            expect(() =>
                openBuild(
                    { title: 'v', data: testCase.data, steps: vectorSteps },
                    vectorPalette,
                    limits,
                ),
            ).not.toThrow();
        }
    });
});
