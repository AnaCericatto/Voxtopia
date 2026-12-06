import type { BuildSize, PieceDescriptor } from '@/types';

import { createEditorStore } from './store';
import type { EditorLimits } from './store';
import type { EditorBuild } from './state';

const defaultLimits: EditorLimits = {
    width: 64,
    height: 32,
    depth: 64,
    blocks: 20000,
    palette: 32,
    steps: 100,
};

export function piece(n: number): PieceDescriptor {
    return {
        id: `01${n.toString(16).padStart(24, '0')}`,
        name: `Piece ${n}`,
        kind: 'cube',
        base_color: '#FFFFFF',
        is_official: true,
    };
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
