import type { PieceDescriptor } from '@/types';

import { cellKey } from './state';
import type { Block, EditorBuild } from './state';

const COLORS = [
    '#FF6B6B',
    '#FFE66D',
    '#4ECDC4',
    '#45B7D1',
    '#A388EE',
    '#F7A072',
];

/** Six fake cubes in the accent colors. Only for the demo page, never saved. */
export function demoPalette(): PieceDescriptor[] {
    return COLORS.map((color, i) => ({
        id: `01${i.toString(16).padStart(24, '0')}`,
        name: `Demo ${i + 1}`,
        kind: 'cube',
        base_color: color,
        is_official: true,
    }));
}

export function makeDemoBuild(): EditorBuild {
    const size = { w: 40, h: 20, d: 40 };
    const blocks = new Map<number, Block>();

    for (let y = 0; y < 16; y++) {
        for (let x = 4 + y; x < 36 - y; x++) {
            for (let z = 4 + y; z < 36 - y; z++) {
                blocks.set(cellKey(size, x, y, z), {
                    x,
                    y,
                    z,
                    piece: y % COLORS.length,
                    rotation: 0,
                    step: 0,
                });
            }
        }
    }

    return {
        size,
        palette: demoPalette(),
        blocks,
        steps: [{ title: 'Step 1', note: null }],
    };
}
