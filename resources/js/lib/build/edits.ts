import type { Rotation } from '@/types';

import { brushCells } from './brush';
import type { BrushSize } from './brush';
import type { CellChange } from './history';
import type { Cell } from './picking';
import { cellKey, insideGrid, nextRotation } from './state';
import type { Block, EditorBuild } from './state';

/**
 * The rules of each editing tool, as pure functions: they look at the build and say
 * which cells would change, without changing anything. The store applies the changes
 * (and records them for undo), so none of these needs a store to be tested.
 */

/** What a place action did, so the UI can say "3 cells were skipped". */
export type PlaceResult = {
    placed: number;
    skippedOccupied: number;
    skippedOutside: number;
    skippedLimit: number;
};

export type RemoveResult = { removed: number };

export type ReplaceResult = { replaced: number; unchanged: number };

export type AssignResult = { assigned: number; unchanged: number };

/** What the changes of one action are, and what to tell the user about them. */
export type Edit<Result> = { changes: CellChange[]; result: Result };

/** The piece that is placed: which one, turned how, and into which step. */
export type Placement = { piece: number; rotation: Rotation; step: number };

/** Whether the user can see, and so change, a block (later steps can be hidden). */
export type IsShown = (block: Block) => boolean;

/** The block in a cell, if the cell is in the grid and the block is shown. */
export function shownBlockAt(
    build: EditorBuild,
    cell: Cell,
    isShown: IsShown,
): { key: number; block: Block } | undefined {
    if (!insideGrid(build.size, cell.x, cell.y, cell.z)) {
        return undefined;
    }

    const key = cellKey(build.size, cell.x, cell.y, cell.z);
    const block = build.blocks.get(key);

    return block !== undefined && isShown(block) ? { key, block } : undefined;
}

/** The shown blocks inside the brush box. */
function shownBlocksInBrush(
    build: EditorBuild,
    corner: Cell,
    brush: BrushSize,
    isShown: IsShown,
): { key: number; block: Block }[] {
    const found: { key: number; block: Block }[] = [];

    for (const cell of brushCells(corner, brush)) {
        const hit = shownBlockAt(build, cell, isShown);

        if (hit !== undefined) {
            found.push(hit);
        }
    }

    return found;
}

/**
 * Fills the free cells of the brush box with the piece. Cells outside the grid, cells
 * that already have a block and cells past the block limit are skipped and counted.
 * With no `placement` (no piece can be used) nothing is placed.
 */
export function planPlace(
    build: EditorBuild,
    corner: Cell,
    brush: BrushSize,
    placement: Placement | null,
    blockLimit: number,
): Edit<PlaceResult> {
    const result: PlaceResult = {
        placed: 0,
        skippedOccupied: 0,
        skippedOutside: 0,
        skippedLimit: 0,
    };
    const changes: CellChange[] = [];

    if (placement === null) {
        return { changes, result };
    }

    let count = build.blocks.size;

    for (const cell of brushCells(corner, brush)) {
        if (!insideGrid(build.size, cell.x, cell.y, cell.z)) {
            result.skippedOutside++;
            continue;
        }

        const key = cellKey(build.size, cell.x, cell.y, cell.z);

        if (build.blocks.has(key)) {
            result.skippedOccupied++;
            continue;
        }

        if (count >= blockLimit) {
            result.skippedLimit++;
            continue;
        }

        changes.push({
            key,
            before: undefined,
            after: { ...cell, ...placement },
        });
        count++;
    }

    result.placed = changes.length;

    return { changes, result };
}

/** Removes the shown blocks inside the brush box. */
export function planRemove(
    build: EditorBuild,
    corner: Cell,
    brush: BrushSize,
    isShown: IsShown,
): Edit<RemoveResult> {
    const changes = shownBlocksInBrush(build, corner, brush, isShown).map(
        ({ key, block }): CellChange => ({
            key,
            before: block,
            after: undefined,
        }),
    );

    return { changes, result: { removed: changes.length } };
}

/**
 * Changes the piece of the shown blocks inside the brush box. Only the piece changes:
 * a block keeps its place, its rotation and its step, and an empty cell stays empty.
 * With no `piece` (none can be used) nothing changes.
 */
export function planReplace(
    build: EditorBuild,
    corner: Cell,
    brush: BrushSize,
    isShown: IsShown,
    piece: number | null,
): Edit<ReplaceResult> {
    const changes: CellChange[] = [];
    let unchanged = 0;

    if (piece !== null) {
        for (const { key, block } of shownBlocksInBrush(
            build,
            corner,
            brush,
            isShown,
        )) {
            if (block.piece === piece) {
                unchanged++;
            } else {
                changes.push({
                    key,
                    before: block,
                    after: { ...block, piece },
                });
            }
        }
    }

    return { changes, result: { replaced: changes.length, unchanged } };
}

/** Moves the shown blocks inside the brush box to a step. Only the step changes. */
export function planAssign(
    build: EditorBuild,
    corner: Cell,
    brush: BrushSize,
    isShown: IsShown,
    step: number,
): Edit<AssignResult> {
    const changes: CellChange[] = [];
    let unchanged = 0;

    for (const { key, block } of shownBlocksInBrush(
        build,
        corner,
        brush,
        isShown,
    )) {
        if (block.step === step) {
            unchanged++;
        } else {
            changes.push({ key, before: block, after: { ...block, step } });
        }
    }

    return { changes, result: { assigned: changes.length, unchanged } };
}

/** Turns one shown block a quarter. No change when there is no such block. */
export function planRotate(
    build: EditorBuild,
    cell: Cell,
    isShown: IsShown,
): CellChange[] {
    const hit = shownBlockAt(build, cell, isShown);

    if (hit === undefined) {
        return [];
    }

    return [
        {
            key: hit.key,
            before: hit.block,
            after: { ...hit.block, rotation: nextRotation(hit.block.rotation) },
        },
    ];
}
