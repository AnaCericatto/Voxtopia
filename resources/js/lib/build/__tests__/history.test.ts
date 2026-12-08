import { describe, expect, it } from 'vite-plus/test';

import {
    applyCommand,
    emptyHistory,
    mergeChange,
    popRedo,
    popUndo,
    record,
} from '../history';
import type { CellChange, Command } from '../history';
import { block, must } from './test-helpers';

function placed(key: number): CellChange {
    return { key, before: undefined, after: block(key, 0, 0) };
}

describe('mergeChange', () => {
    it('keeps one entry per cell, with the first before and the last after', () => {
        const changes = new Map<number, CellChange>();

        mergeChange(changes, {
            key: 1,
            before: undefined,
            after: block(1, 0, 0, { piece: 0 }),
        });
        mergeChange(changes, {
            key: 1,
            before: block(1, 0, 0, { piece: 0 }),
            after: block(1, 0, 0, { piece: 2 }),
        });

        expect([...changes.values()]).toEqual([
            { key: 1, before: undefined, after: block(1, 0, 0, { piece: 2 }) },
        ]);
    });

    it('drops a change that was undone by a later one', () => {
        const changes = new Map<number, CellChange>();

        mergeChange(changes, placed(1));
        mergeChange(changes, {
            key: 1,
            before: block(1, 0, 0),
            after: undefined,
        });

        expect(changes.size).toBe(0);
    });
});

describe('applyCommand', () => {
    const command: Command = [
        placed(1),
        { key: 2, before: block(2, 0, 0), after: undefined },
    ];

    it('redoes a command', () => {
        const blocks = new Map([[2, block(2, 0, 0)]]);

        const next = applyCommand(blocks, command, 'redo');

        expect([...next.keys()]).toEqual([1]);
    });

    it('undoes a command', () => {
        const blocks = new Map([[1, block(1, 0, 0)]]);

        const next = applyCommand(blocks, command, 'undo');

        expect([...next.keys()]).toEqual([2]);
    });

    it('does not change the map it was given', () => {
        const blocks = new Map([[2, block(2, 0, 0)]]);

        applyCommand(blocks, command, 'redo');

        expect([...blocks.keys()]).toEqual([2]);
    });
});

describe('record, popUndo and popRedo', () => {
    it('moves a command from undo to redo and back', () => {
        const command = [placed(1)];
        let history = record(emptyHistory, command);

        const undone = popUndo(history);
        expect(undone?.command).toBe(command);
        history = must(undone, 'undone command').history;
        expect(history.undo).toHaveLength(0);
        expect(history.redo).toHaveLength(1);

        const redone = popRedo(history);
        expect(redone?.command).toBe(command);
        expect(redone?.history.undo).toHaveLength(1);
        expect(redone?.history.redo).toHaveLength(0);
    });

    it('returns null when there is nothing to undo or redo', () => {
        expect(popUndo(emptyHistory)).toBe(null);
        expect(popRedo(emptyHistory)).toBe(null);
    });

    it('clears the redo list when something new happens', () => {
        let history = record(emptyHistory, [placed(1)]);
        history = must(popUndo(history), 'undone command').history;

        history = record(history, [placed(2)]);

        expect(history.redo).toHaveLength(0);
    });

    it('keeps only the newest commands', () => {
        let history = emptyHistory;

        for (let key = 1; key <= 5; key++) {
            history = record(history, [placed(key)], 3);
        }

        expect(history.undo.map((command) => must(command[0]).key)).toEqual([
            3, 4, 5,
        ]);
    });
});
