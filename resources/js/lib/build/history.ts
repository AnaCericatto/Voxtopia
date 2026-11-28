import type { Block } from './state';

/** What happened to one cell: `before` and `after` are undefined for "no block". */
export type CellChange = {
    key: number;
    before: Block | undefined;
    after: Block | undefined;
};

/** One undo step: the cells it changed, once each. */
export type Command = CellChange[];

export type History = {
    undo: Command[];
    redo: Command[];
};

/** How many commands the history keeps. */
export const HISTORY_LIMIT = 100;

export const emptyHistory: History = { undo: [], redo: [] };

export function sameBlock(a: Block | undefined, b: Block | undefined): boolean {
    if (a === undefined || b === undefined) {
        return a === b;
    }

    return (
        a.x === b.x &&
        a.y === b.y &&
        a.z === b.z &&
        a.piece === b.piece &&
        a.rotation === b.rotation &&
        a.step === b.step
    );
}

/**
 * Adds a change to a set of changes that has one entry per cell: the first `before`
 * and the last `after` win, and changes that cancel each other out disappear. This is
 * what lets a whole mouse drag be one undo step.
 */
export function mergeChange(
    changes: Map<number, CellChange>,
    change: CellChange,
): void {
    const earlier = changes.get(change.key);

    if (earlier === undefined) {
        changes.set(change.key, change);

        return;
    }

    if (sameBlock(earlier.before, change.after)) {
        changes.delete(change.key);

        return;
    }

    changes.set(change.key, {
        key: change.key,
        before: earlier.before,
        after: change.after,
    });
}

/** The blocks after undoing (`before`) or redoing (`after`) a command. */
export function applyCommand(
    blocks: Map<number, Block>,
    command: Command,
    direction: 'undo' | 'redo',
): Map<number, Block> {
    const next = new Map(blocks);

    for (const change of command) {
        const block = direction === 'undo' ? change.before : change.after;

        if (block === undefined) {
            next.delete(change.key);
        } else {
            next.set(change.key, block);
        }
    }

    return next;
}

/** A new command: it goes on the undo list, the redo list is cleared, the oldest is dropped. */
export function record(
    history: History,
    command: Command,
    limit: number = HISTORY_LIMIT,
): History {
    const undo = [...history.undo, command];

    return {
        undo: undo.length > limit ? undo.slice(undo.length - limit) : undo,
        redo: [],
    };
}

/** Takes the last command off the undo list and puts it on the redo list. */
export function popUndo(
    history: History,
): { history: History; command: Command } | null {
    const command = history.undo.at(-1);

    if (command === undefined) {
        return null;
    }

    return {
        command,
        history: {
            undo: history.undo.slice(0, -1),
            redo: [...history.redo, command],
        },
    };
}

/** Takes the last command off the redo list and puts it back on the undo list. */
export function popRedo(
    history: History,
): { history: History; command: Command } | null {
    const command = history.redo.at(-1);

    if (command === undefined) {
        return null;
    }

    return {
        command,
        history: {
            undo: [...history.undo, command],
            redo: history.redo.slice(0, -1),
        },
    };
}
