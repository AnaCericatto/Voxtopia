import type { PieceDescriptor } from '@/types';

import type { Block } from './state';

export type Need = {
    piece: PieceDescriptor;
    count: number;
};

/** For `sort`: the most used first, and by name when two are used the same. */
function mostUsedFirst(
    countA: number,
    nameA: string,
    countB: number,
    nameB: string,
): number {
    return countB - countA || nameA.localeCompare(nameB);
}

/**
 * What it takes to build one step: how many blocks of each piece the step adds, the most
 * used first. Pieces the step does not use are left out.
 */
export function needsForStep(
    blocks: Map<number, Block>,
    palette: PieceDescriptor[],
    step: number,
): Need[] {
    const counts = new Map<number, number>();

    for (const block of blocks.values()) {
        if (block.step === step) {
            counts.set(block.piece, (counts.get(block.piece) ?? 0) + 1);
        }
    }

    const needs: Need[] = [];

    for (const [index, count] of counts) {
        const piece = palette[index];

        if (piece !== undefined) {
            needs.push({ piece, count });
        }
    }

    return needs.sort((a, b) =>
        mostUsedFirst(a.count, a.piece.name, b.count, b.piece.name),
    );
}

/** A list of pieces with a count, the most used first (the whole build's materials). */
export function sortByCount(pieces: PieceDescriptor[]): PieceDescriptor[] {
    return [...pieces].sort((a, b) =>
        mostUsedFirst(a.count ?? 0, a.name, b.count ?? 0, b.name),
    );
}

/**
 * The materials of the whole build as a list of needs, the most used first. The server
 * counts the blocks of each piece (`count`), so nothing is counted again here.
 */
export function materialsOf(pieces: PieceDescriptor[]): Need[] {
    return sortByCount(pieces).map((piece) => ({
        piece,
        count: piece.count ?? 0,
    }));
}
