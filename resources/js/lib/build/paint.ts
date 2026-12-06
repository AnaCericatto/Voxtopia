import type { Hover } from './picking';
import { cellKey } from './state';
import type { Cell } from './state';
import type { EditorStore } from './store';
import type { Tool } from './tool';

/** What a whole stroke did, so the UI can say "placed 12, skipped 2". */
export type PaintTotals = {
    tool: Tool;
    placed: number;
    removed: number;
    replaced: number;
    assigned: number;
    rotated: number;
    picked: boolean;
    skipped: number;
};

type Stroke = {
    tool: Tool;
    /** The layer the stroke started on. Place and remove stay on it (see `move`). */
    y: number;
    visited: Set<number>;
    totals: PaintTotals;
};

/**
 * Turns "hold the left button and move" into store actions. The 3D view tells it which
 * cell is under the mouse; the painter decides what that means for the current tool and
 * groups the whole drag into one undo step.
 */
export function createPainter(store: EditorStore) {
    let stroke: Stroke | null = null;

        const apply = (current: Stroke, cell: Cell): void => {
        const state = store.getState();
        const key = cellKey(state.build.size, cell.x, cell.y, cell.z);

        // Each cell is handled once per stroke, so moving back and forth does nothing new.
        if (current.visited.has(key)) {
            return;
        }

        current.visited.add(key);

        const { totals } = current;

        switch (current.tool) {
            case 'place': {
                const result = state.place(cell.x, cell.y, cell.z);

                totals.placed += result.placed;
                totals.skipped +=
                    result.skippedOccupied +
                    result.skippedOutside +
                    result.skippedLimit;
                break;
            }
            case 'remove':
                totals.removed += state.remove(cell.x, cell.y, cell.z).removed;
                break;
            case 'replace':
                totals.replaced += state.replace(
                    cell.x,
                    cell.y,
                    cell.z,
                ).replaced;
                break;
            case 'assign':
                totals.assigned += state.assignAt(
                    cell.x,
                    cell.y,
                    cell.z,
                ).assigned;
                break;
            case 'rotate':
                if (state.rotateAt(cell.x, cell.y, cell.z)) {
                    totals.rotated++;
                }
                break;
            case 'pick':
                totals.picked = state.pick(cell.x, cell.y, cell.z);
                break;
        }
    };

    return {
        /** The button went down on a cell. */
        start(hover: Hover): void {
            const tool = store.getState().tool;

            stroke = {
                tool,
                y: hover.cell.y,
                visited: new Set(),
                totals: {
                    tool,
                    placed: 0,
                    removed: 0,
                    replaced: 0,
                    assigned: 0,
                    rotated: 0,
                    picked: false,
                    skipped: 0,
                },
            };

            // Picking changes nothing in the build, so it needs no stroke.
            if (tool !== 'pick') {
                store.getState().beginStroke();
            }

            apply(stroke, hover.cell);
        },

        /** The mouse moved to another cell with the button held. */
        move(hover: Hover): void {
            if (stroke === null || stroke.tool === 'pick') {
                return;
            }

            // Placing and removing stay on the layer where the stroke began. Without
            // this, pointing at the top of a block you just placed would start a tower,
            // and pointing at the block under one you just removed would dig down.
            if (
                (stroke.tool === 'place' || stroke.tool === 'remove') &&
                hover.cell.y !== stroke.y
            ) {
                return;
            }

            apply(stroke, hover.cell);
        },

        /** The button went up (or the mouse left the view). */
        end(): PaintTotals | null {
            if (stroke === null) {
                return null;
            }

            store.getState().endStroke();

            const totals = stroke.totals;
            stroke = null;

            return totals;
        },
    };
}

/** A short sentence about what a stroke did, for the status line. */
export function describeStroke(totals: PaintTotals): string {
    switch (totals.tool) {
        case 'place':
            if (totals.placed === 0 && totals.skipped === 0) {
                return 'Choose a piece first.';
            }

            return totals.skipped > 0
                ? `Placed ${totals.placed}, skipped ${totals.skipped}.`
                : `Placed ${totals.placed}.`;
        case 'remove':
            return totals.removed > 0
                ? `Removed ${totals.removed}.`
                : 'Nothing to remove.';
        case 'replace':
            return totals.replaced > 0
                ? `Replaced ${totals.replaced}.`
                : 'Nothing to replace.';
        case 'assign':
            return totals.assigned > 0
                ? `Moved ${totals.assigned} to this step.`
                : 'Nothing to move.';
        case 'rotate':
            return totals.rotated > 0
                ? `Turned ${totals.rotated}.`
                : 'Nothing to turn.';
        case 'pick':
            return totals.picked ? 'Picked a piece.' : 'Nothing to pick.';
    }
}
