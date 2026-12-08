import type { BuildSize, PieceDescriptor } from '@/types';

import type { KeyInput } from '../keys';
import { cellKey } from '../state';
import type { Block, EditorBuild } from '../state';
import { createEditorStore } from '../store';
import type { EditorLimits } from '../store';

const defaultLimits: EditorLimits = {
    width: 64,
    height: 32,
    depth: 64,
    blocks: 20000,
    palette: 32,
    steps: 100,
};

/** The grid that gives the cell keys of `blockEntry` (big enough for any test block). */
const entrySize: BuildSize = { w: 64, h: 32, d: 64 };

/** A piece. Pieces with different numbers have different ids and names. */
export function piece(
    n: number,
    overrides: Partial<PieceDescriptor> = {},
): PieceDescriptor {
    return {
        id: `01${n.toString(16).padStart(24, '0')}`,
        name: `Piece ${n}`,
        kind: 'cube',
        base_color: '#FFFFFF',
        is_official: true,
        ...overrides,
    };
}

/** A block of the first piece, no rotation, in the first step. */
export function block(
    x: number,
    y: number,
    z: number,
    overrides: Partial<Block> = {},
): Block {
    return { x, y, z, piece: 0, rotation: 0, step: 0, ...overrides };
}

/** A block with its cell key, ready to put in a `Map`. */
export function blockEntry(
    x: number,
    y: number,
    z: number,
    overrides: Partial<Block> = {},
): [number, Block] {
    return [cellKey(entrySize, x, y, z), block(x, y, z, overrides)];
}

/** A key press. Without modifiers, no modifier key is down. */
export function keyInput(
    key: string,
    modifiers: Partial<KeyInput> = {},
): KeyInput {
    return {
        key,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: false,
        ...modifiers,
    };
}

/** The value, or a clear failure when a test expected it to exist. */
export function must<T>(value: T | null | undefined, what = 'value'): T {
    if (value === null || value === undefined) {
        throw new Error(`Expected the ${what} to exist.`);
    }

    return value;
}

type Setup = {
    size?: BuildSize;
    palette?: PieceDescriptor[];
    steps?: number;
    limits?: Partial<EditorLimits>;
    historyLimit?: number;
};

/** A store for an empty build. */
export function makeStore(setup: Setup = {}) {
    const build: EditorBuild = {
        size: setup.size ?? { w: 6, h: 5, d: 6 },
        palette: setup.palette ?? [piece(1), piece(2)],
        blocks: new Map(),
        steps: Array.from({ length: setup.steps ?? 1 }, (_, i) => ({
            title: `Step ${i + 1}`,
            note: null,
        })),
    };

    return createEditorStore({
        title: 'Test build',
        build,
        limits: { ...defaultLimits, ...setup.limits },
        historyLimit: setup.historyLimit,
    });
}
