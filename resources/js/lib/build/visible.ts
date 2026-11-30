import type { Block } from './state';

/**
 * The blocks to draw, grouped by palette piece (one group per instanced mesh).
 * With a layer given, blocks above it are left out
 */
export function visibleBlocksByPiece(
    blocks: Map<number, Block>,
    paletteLength: number,
    hideAboveLayer: number | null,
): Block[][] {
    const groups: Block[][] = Array.from({ length: paletteLength }, () => []);

    for (const block of blocks.values()) {
        if (hideAboveLayer !== null && block.y > hideAboveLayer) {
            continue;
        }

        groups[block.piece]?.push(block);
    }

    return groups;
}
