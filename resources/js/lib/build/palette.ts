import type { PieceDescriptor } from '@/types';

import type { Block } from './state';

/** The palette indexes that at least one block uses. */
function usedPieceIndexes(blocks: Map<number, Block>): Set<number> {
    const used = new Set<number>();

    for (const block of blocks.values()) {
        used.add(block.piece);
    }

    return used;
}

/** How many different pieces the blocks use. This is the number the limit counts. */
export function usedPieceCount(blocks: Map<number, Block>): number {
    return usedPieceIndexes(blocks).size;
}

/**
 * Whether blocks of this piece may be placed. A piece the build already uses always may.
 * A piece it does not use yet takes a new slot, so it needs a free one. Choosing a piece
 * does not use a slot, only placing it does.
 */
export function canUsePiece(
    blocks: Map<number, Block>,
    piece: number,
    limit: number,
): boolean {
    const used = usedPieceIndexes(blocks);

    return used.has(piece) || used.size < limit;
}

/**
 * The palette without the pieces no block uses, in the same order, and where every old
 * index went: `indexes[old]` is the new index, or -1 for a piece that was dropped.
 * Saving uses this, so the stored palette only lists pieces that are in the build.
 */
export function pruneUnused(
    palette: PieceDescriptor[],
    blocks: Map<number, Block>,
): { palette: PieceDescriptor[]; indexes: number[] } {
    const used = usedPieceIndexes(blocks);
    const kept: PieceDescriptor[] = [];
    const indexes: number[] = [];

    palette.forEach((piece, index) => {
        if (used.has(index)) {
            indexes.push(kept.length);
            kept.push(piece);
        } else {
            indexes.push(-1);
        }
    });

    return { palette: kept, indexes };
}

const NO_PIECE_COLOR = '#ffffff';

/** The color of a piece, for the ghost under the mouse. White when none is selected. */
export function pieceColor(
    palette: PieceDescriptor[],
    index: number | null,
): string {
    if (index === null) {
        return NO_PIECE_COLOR;
    }

    return palette[index]?.base_color ?? NO_PIECE_COLOR;
}
