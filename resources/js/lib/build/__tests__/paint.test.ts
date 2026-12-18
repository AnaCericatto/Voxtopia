import { describe, expect, it } from 'vite-plus/test';

import { createPainter, describeStroke } from '../paint';
import type { PaintTotals } from '../paint';
import type { Hover } from '../picking';
import { makeStore, must } from './test-helpers';

const at = (
    x: number,
    y: number,
    z: number,
    mode: Hover['mode'] = 'ghost',
): Hover => ({
    cell: { x, y, z },
    mode,
});

describe('painting with the place tool', () => {
    it('places a block on every cell the mouse passes', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(1, 0, 0));
        painter.move(at(2, 0, 0));
        const totals = painter.end();

        expect(store.getState().build.blocks.size).toBe(3);
        expect(totals?.placed).toBe(3);
    });

    it('is one undo step', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(1, 0, 0));
        painter.end();

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('stays on the layer where the stroke began', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 1, 0));
        painter.move(at(1, 2, 0)); // the top of a block just placed: ignored
        painter.move(at(2, 1, 0));
        painter.end();

        const ys = [...store.getState().build.blocks.values()].map((b) => b.y);

        expect(ys).toEqual([1, 1]);
    });

    it('handles a cell once even if the mouse comes back to it', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(1, 0, 0));
        painter.move(at(0, 0, 0));
        const totals = painter.end();

        expect(totals?.placed).toBe(2);
        expect(totals?.skipped).toBe(0);
    });

    it('counts what it skipped', () => {
        const store = makeStore();
        store.getState().place(1, 0, 0);
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(1, 0, 0));
        const totals = painter.end();

        expect(totals).toEqual({
            tool: 'place',
            placed: 1,
            removed: 0,
            replaced: 0,
            assigned: 0,
            rotated: 0,
            picked: false,
            skipped: 1,
        });
    });
});

describe('painting with the other tools', () => {
    function row() {
        const store = makeStore();

        for (const x of [0, 1, 2]) {
            store.getState().place(x, 0, 0);
        }

        return store;
    }

    it('remove erases along the path, in one undo step', () => {
        const store = row();
        store.getState().setTool('remove');
        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(1, 0, 0, 'outline'));
        painter.move(at(0, 1, 0, 'outline')); // another layer: ignored
        const totals = painter.end();

        expect(totals?.removed).toBe(2);
        expect(store.getState().build.blocks.size).toBe(1);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(3);
    });

    it('remove starts on an empty cell and still erases the blocks it passes', () => {
        const store = row();
        store.getState().setTool('remove');
        const painter = createPainter(store);

        painter.start(at(5, 0, 0, 'outline')); // nothing here
        painter.move(at(2, 0, 0, 'outline'));
        painter.move(at(1, 0, 0, 'outline'));
        const totals = painter.end();

        expect(totals?.removed).toBe(2);
        expect(store.getState().build.blocks.size).toBe(1);

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(3);
    });

    it('rotate turns each block once', () => {
        const store = row();
        store.getState().setTool('rotate');
        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(1, 0, 0, 'outline'));
        painter.move(at(0, 0, 0, 'outline'));
        const totals = painter.end();

        const rotations = [...store.getState().build.blocks.values()]
            .sort((a, b) => a.x - b.x)
            .map((b) => b.rotation);

        expect(totals?.rotated).toBe(2);
        expect(rotations).toEqual([1, 1, 0]);
    });

    it('pick works on the first cell only, then the tool is place', () => {
        const store = row();
        store.getState().setTool('pick');
        const painter = createPainter(store);

        painter.start(at(1, 0, 0, 'outline'));
        painter.move(at(2, 0, 0, 'outline'));
        const totals = painter.end();

        expect(totals?.picked).toBe(true);
        expect(store.getState().tool).toBe('place');
        expect(store.getState().build.blocks.size).toBe(3);
        expect(store.getState().canUndo).toBe(true); // only the three places before
    });
});

describe('painting with the replace tool', () => {
    it('replaces the blocks along the path, in one undo step', () => {
        const store = makeStore();

        for (const x of [0, 1, 2]) {
            store.getState().place(x, 0, 0);
        }

        store
            .getState()
            .selectPiece({ ...must(store.getState().build.palette[1]) });
        store.getState().setTool('replace');
        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(1, 0, 0, 'outline'));
        painter.move(at(5, 0, 5, 'outline')); // empty cell: nothing happens
        const totals = painter.end();

        expect(totals?.replaced).toBe(2);

        const pieces = [...store.getState().build.blocks.values()]
            .sort((a, b) => a.x - b.x)
            .map((b) => b.piece);

        expect(pieces).toEqual([1, 1, 0]);

        store.getState().undo();

        expect(
            [...store.getState().build.blocks.values()].map((b) => b.piece),
        ).toEqual([0, 0, 0]);
    });
});

describe('a painter that was not started', () => {
    it('ignores moves and has nothing to end', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.move(at(0, 0, 0));

        expect(painter.end()).toBe(null);
        expect(store.getState().build.blocks.size).toBe(0);
    });
});

describe('describeStroke', () => {
    const totals = (changes: Partial<PaintTotals>): PaintTotals => ({
        tool: 'place',
        placed: 0,
        removed: 0,
        replaced: 0,
        assigned: 0,
        rotated: 0,
        picked: false,
        skipped: 0,
        ...changes,
    });

    it('says what was placed and skipped', () => {
        expect(describeStroke(totals({ placed: 12 }))).toBe('Placed 12.');
        expect(describeStroke(totals({ placed: 3, skipped: 2 }))).toBe(
            'Placed 3, skipped 2.',
        );
        expect(describeStroke(totals({ tool: 'replace', replaced: 3 }))).toBe(
            'Replaced 3.',
        );
        expect(describeStroke(totals({ tool: 'replace' }))).toBe(
            'Nothing to replace.',
        );
    });

    it('asks for a piece when nothing could be placed at all', () => {
        expect(describeStroke(totals({}))).toBe('Choose a piece first.');
    });

    it('describes the other tools', () => {
        expect(describeStroke(totals({ tool: 'remove', removed: 4 }))).toBe(
            'Removed 4.',
        );
        expect(describeStroke(totals({ tool: 'remove' }))).toBe(
            'Nothing to remove.',
        );
        expect(describeStroke(totals({ tool: 'pick', picked: true }))).toBe(
            'Picked a piece.',
        );
        expect(describeStroke(totals({ tool: 'pick' }))).toBe(
            'Nothing to pick.',
        );
    });

    it('says how many blocks moved to the step', () => {
        expect(describeStroke(totals({ tool: 'assign', assigned: 4 }))).toBe(
            'Moved 4 to this step.',
        );
        expect(describeStroke(totals({ tool: 'assign' }))).toBe(
            'Nothing to move.',
        );
    });
});

describe('painting with the assign tool', () => {
    it('moves every block the mouse passes into the current step', () => {
        const store = makeStore({ steps: 2 });

        store.getState().setBrushWidth(1);
        store.getState().place(0, 0, 0);
        store.getState().place(1, 0, 0);
        store.getState().place(2, 0, 0);
        store.getState().setCurrentStep(1);
        store.getState().setTool('assign');

        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(1, 0, 0, 'outline'));
        const totals = painter.end();

        const steps = [...store.getState().build.blocks.values()]
            .sort((a, b) => a.x - b.x)
            .map((block) => block.step);

        expect(steps).toEqual([1, 1, 0]);
        expect(totals?.assigned).toBe(2);

        // The whole drag is one undo.
        store.getState().undo();

        expect(
            [...store.getState().build.blocks.values()].map((b) => b.step),
        ).toEqual([0, 0, 0]);
    });
});

describe('painting a straight line (Shift held)', () => {
    type Position = [x: number, y: number, z: number];

    const cellsOf = (store: ReturnType<typeof makeStore>): Position[] =>
        [...store.getState().build.blocks.values()]
            .map((b): Position => [b.x, b.y, b.z])
            .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

    it('goes along the axis the mouse moved on, and ignores the other one', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(1, 0, 1));
        painter.move(at(4, 0, 2), true); // mostly along x, a little off in z
        painter.end();

        expect(cellsOf(store)).toEqual([
            [1, 0, 1],
            [2, 0, 1],
            [3, 0, 1],
            [4, 0, 1],
        ]);
    });

    it('fills the cells the mouse jumped over', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(0, 0, 5), true);
        const totals = painter.end();

        expect(store.getState().build.blocks.size).toBe(6);
        expect(totals?.placed).toBe(6);
    });

    it('keeps the direction it started with, even when the mouse drifts the other way', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(2, 0, 0), true); // x decides
        painter.move(at(2, 0, 9), true); // z is farther now, but the line stays on x

        painter.end();

        expect(cellsOf(store)).toEqual([
            [0, 0, 0],
            [1, 0, 0],
            [2, 0, 0],
        ]);
    });

    it('does nothing until the mouse leaves the first cell', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(2, 0, 2));
        painter.move(at(2, 0, 2), true);
        const totals = painter.end();

        expect(totals?.placed).toBe(1);
    });

    it('is one undo step', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(5, 0, 0), true);
        painter.end();

        store.getState().undo();

        expect(store.getState().build.blocks.size).toBe(0);
        expect(store.getState().canUndo).toBe(false);
    });

    it('stays on the layer of the stroke, even if the mouse points at the top of a block', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 1, 0));
        painter.move(at(3, 2, 0), true); // pointing at the top of a block: y is ignored
        painter.end();

        expect(cellsOf(store).map((c) => c[1])).toEqual([1, 1, 1, 1]);
    });

    it('cannot go up and down with the place tool', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(0, 5, 0), true); // only y changed: no x or z line
        const totals = painter.end();

        expect(totals?.placed).toBe(1);
    });

    it('goes freehand again when Shift is released', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(2, 0, 0), true);
        painter.move(at(2, 0, 1)); // Shift up: follows the mouse
        painter.move(at(3, 0, 1));
        painter.end();

        expect(cellsOf(store)).toEqual([
            [0, 0, 0],
            [1, 0, 0],
            [2, 0, 0],
            [2, 0, 1],
            [3, 0, 1],
        ]);
    });

    it('starts a new line from the last cell when Shift goes down again, in any direction', () => {
        const store = makeStore();
        const painter = createPainter(store);

        painter.start(at(0, 0, 0));
        painter.move(at(2, 0, 0), true); // line along x
        painter.move(at(2, 0, 0)); // Shift up, still on the same cell
        painter.move(at(2, 0, 3), true); // Shift down: a new line, along z
        painter.end();

        expect(cellsOf(store)).toEqual([
            [0, 0, 0],
            [1, 0, 0],
            [2, 0, 0],
            [2, 0, 1],
            [2, 0, 2],
            [2, 0, 3],
        ]);
    });

    it('remove is flat like place: it cannot go up', () => {
        const store = makeStore();

        for (const y of [0, 1, 2]) {
            store.getState().place(0, y, 0);
        }

        store.getState().setTool('remove');
        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(0, 2, 0, 'outline'), true); // only y changed: no line
        const totals = painter.end();

        expect(totals?.removed).toBe(1);
        expect(store.getState().build.blocks.size).toBe(2);
    });

    it('replace can go up and down', () => {
        const store = makeStore();

        for (const y of [0, 1, 2]) {
            store.getState().place(0, y, 0);
        }

        store
            .getState()
            .selectPiece({ ...must(store.getState().build.palette[1]) });
        store.getState().setTool('replace');
        const painter = createPainter(store);

        painter.start(at(0, 0, 0, 'outline'));
        painter.move(at(0, 2, 0, 'outline'), true);
        const totals = painter.end();

        expect(totals?.replaced).toBe(3);
    });
});
