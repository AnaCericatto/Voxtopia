import { describe, expect, it } from 'vite-plus/test';

import type { PieceDescriptor } from '@/types';

import type { KeyInput } from './shortcuts';
import type { Block } from './state';
import {
    clampPosition,
    frameBlocks,
    isLastPosition,
    needsForStep,
    nextPosition,
    previousPosition,
    sortByCount,
    stepAtPosition,
    viewerKey,
} from './viewer';

const pieceNamed = (id: string, name: string, count?: number) =>
    ({
        id,
        name,
        kind: 'cube',
        base_color: '#ff0000',
        is_official: true,
        count,
    }) as PieceDescriptor;

const blockAt = (
    x: number,
    y: number,
    z: number,
    piece = 0,
    step = 0,
): [number, Block] => [x, { x, y, z, piece, rotation: 0, step }];

const key = (name: string, extra: Partial<KeyInput> = {}): KeyInput => ({
    key: name,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...extra,
});

describe('positions', () => {
    it('shows the finished build at position 0 and step p - 1 after that', () => {
        expect(stepAtPosition(0)).toBeNull();
        expect(stepAtPosition(1)).toBe(0);
        expect(stepAtPosition(3)).toBe(2);
    });

    it('moves forward and back, and stops at both ends', () => {
        expect(nextPosition(0, 3)).toBe(1);
        expect(nextPosition(3, 3)).toBe(3);
        expect(previousPosition(2, 3)).toBe(1);
        expect(previousPosition(0, 3)).toBe(0);
    });

    it('knows the last position', () => {
        expect(isLastPosition(2, 3)).toBe(false);
        expect(isLastPosition(3, 3)).toBe(true);
    });

    it('keeps a position inside the list', () => {
        expect(clampPosition(-4, 3)).toBe(0);
        expect(clampPosition(9, 3)).toBe(3);
        expect(clampPosition(1.8, 3)).toBe(1);
    });
});

describe('viewerKey', () => {
    it('maps the left and right arrows', () => {
        expect(viewerKey(key('ArrowLeft'))).toBe('previous');
        expect(viewerKey(key('ArrowRight'))).toBe('next');
    });

    it('leaves other keys alone', () => {
        expect(viewerKey(key('ArrowUp'))).toBeNull();
        expect(viewerKey(key('a'))).toBeNull();
    });

    it('leaves arrows with a modifier to the browser', () => {
        for (const extra of [
            { ctrlKey: true },
            { metaKey: true },
            { altKey: true },
            { shiftKey: true },
        ]) {
            expect(viewerKey(key('ArrowLeft', extra))).toBeNull();
        }
    });
});

describe('needsForStep', () => {
    const palette = [pieceNamed('a', 'Red cube'), pieceNamed('b', 'Blue cube')];

    it('counts the blocks a step adds, per piece, the most used first', () => {
        const blocks = new Map([
            blockAt(0, 0, 0, 0, 0),
            blockAt(1, 0, 0, 1, 1),
            blockAt(2, 0, 0, 1, 1),
            blockAt(3, 0, 0, 0, 1),
            blockAt(4, 0, 0, 1, 1),
        ]);

        const needs = needsForStep(blocks, palette, 1);

        expect(needs.map((need) => [need.piece.name, need.count])).toEqual([
            ['Blue cube', 3],
            ['Red cube', 1],
        ]);
    });

    it('lists only the pieces the step uses', () => {
        const blocks = new Map([
            blockAt(0, 0, 0, 0, 0),
            blockAt(1, 0, 0, 1, 1),
        ]);

        expect(needsForStep(blocks, palette, 0)).toHaveLength(1);
    });

    it('is empty for a step without blocks', () => {
        expect(needsForStep(new Map(), palette, 0)).toEqual([]);
    });

    it('orders pieces with the same count by name', () => {
        const blocks = new Map([blockAt(0, 0, 0, 1), blockAt(1, 0, 0, 0)]);

        expect(
            needsForStep(blocks, palette, 0).map((need) => need.piece.name),
        ).toEqual(['Blue cube', 'Red cube']);
    });
});

describe('sortByCount', () => {
    it('puts the most used piece first, without changing the list it was given', () => {
        const pieces = [
            pieceNamed('a', 'Red cube', 2),
            pieceNamed('b', 'Blue cube', 9),
            pieceNamed('c', 'Green cube', 9),
        ];

        expect(sortByCount(pieces).map((piece) => piece.name)).toEqual([
            'Blue cube',
            'Green cube',
            'Red cube',
        ]);
        expect(pieces[0]?.name).toBe('Red cube');
    });
});

describe('frameBlocks', () => {
    const size = { w: 64, h: 32, d: 64 };

    it('looks at the middle of the blocks, not the middle of the grid', () => {
        const blocks = new Map([blockAt(10, 0, 20), blockAt(13, 5, 23)]);

        // The blocks fill x 10..14, y 0..6 and z 20..24.
        expect(frameBlocks(size, blocks).target).toEqual([12, 3, 22]);
    });

    it('looks at the middle of the grid when there are no blocks', () => {
        expect(frameBlocks(size, new Map()).target).toEqual([32, 16, 32]);
    });

    it('places the camera away from the target, and farther for a bigger build', () => {
        const small = frameBlocks(size, new Map([blockAt(0, 0, 0)]));
        const big = frameBlocks(
            size,
            new Map([blockAt(0, 0, 0), blockAt(40, 20, 40)]),
        );

        const away = (frame: ReturnType<typeof frameBlocks>) =>
            Math.hypot(
                frame.position[0] - frame.target[0],
                frame.position[1] - frame.target[1],
                frame.position[2] - frame.target[2],
            );

        expect(away(small)).toBeGreaterThan(0);
        expect(away(big)).toBeGreaterThan(away(small));
    });

    it('lets the camera go at least as far as the whole grid', () => {
        const frame = frameBlocks(size, new Map([blockAt(0, 0, 0)]));

        expect(frame.maxDistance).toBeGreaterThanOrEqual(size.w + size.d);
    });
});
