import { describe, expect, it } from 'vite-plus/test';

import {
    applyShortcut,
    isSaveShortcut,
    shortcutFor,
    wheelStep,
} from '../shortcuts';
import { keyInput, makeStore } from './test-helpers';

describe('shortcutFor', () => {
    it('chooses the tools with B, E and I (upper or lower case)', () => {
        expect(shortcutFor(keyInput('b'))).toEqual({
            type: 'tool',
            tool: 'place',
        });
        expect(shortcutFor(keyInput('E'))).toEqual({
            type: 'tool',
            tool: 'remove',
        });
        expect(shortcutFor(keyInput('i'))).toEqual({
            type: 'tool',
            tool: 'pick',
        });
        expect(shortcutFor(keyInput('r'))).toEqual({
            type: 'tool',
            tool: 'replace',
        });
        expect(shortcutFor(keyInput('a'))).toEqual({
            type: 'tool',
            tool: 'assign',
        });
    });

    it('moves the layer with [ and ] or Page Down and Page Up', () => {
        expect(shortcutFor(keyInput('['))).toEqual({
            type: 'layer',
            delta: -1,
        });
        expect(shortcutFor(keyInput(']'))).toEqual({ type: 'layer', delta: 1 });
        expect(shortcutFor(keyInput('PageDown'))).toEqual({
            type: 'layer',
            delta: -1,
        });
        expect(shortcutFor(keyInput('PageUp'))).toEqual({
            type: 'layer',
            delta: 1,
        });
    });

    it('undoes with Ctrl+Z or Cmd+Z', () => {
        expect(shortcutFor(keyInput('z', { ctrlKey: true }))).toEqual({
            type: 'undo',
        });
        expect(shortcutFor(keyInput('z', { metaKey: true }))).toEqual({
            type: 'undo',
        });
    });

    it('redoes with Ctrl+Shift+Z or Ctrl+Y', () => {
        expect(
            shortcutFor(keyInput('Z', { ctrlKey: true, shiftKey: true })),
        ).toEqual({ type: 'redo' });
        expect(shortcutFor(keyInput('y', { ctrlKey: true }))).toEqual({
            type: 'redo',
        });
    });

    it('ignores other combinations, so browser shortcuts keep working', () => {
        expect(shortcutFor(keyInput('b', { ctrlKey: true }))).toBe(null);
        expect(shortcutFor(keyInput('e', { altKey: true }))).toBe(null);
        expect(shortcutFor(keyInput('B', { shiftKey: true }))).toBe(null);
        expect(shortcutFor(keyInput('t'))).toBe(null);
        expect(shortcutFor(keyInput('Enter'))).toBe(null);
    });
});

describe('applyShortcut', () => {
    it('changes the tool', () => {
        const store = makeStore();

        applyShortcut(store, { type: 'tool', tool: 'remove' });

        expect(store.getState().tool).toBe('remove');
    });

    it('moves the layer and stays inside the grid', () => {
        const store = makeStore(); // 5 layers

        applyShortcut(store, { type: 'layer', delta: -1 });
        expect(store.getState().layer).toBe(0);

        for (let i = 0; i < 9; i++) {
            applyShortcut(store, { type: 'layer', delta: 1 });
        }

        expect(store.getState().layer).toBe(4);
    });

    it('undoes and redoes', () => {
        const store = makeStore();
        store.getState().place(0, 0, 0);

        applyShortcut(store, { type: 'undo' });
        expect(store.getState().build.blocks.size).toBe(0);

        applyShortcut(store, { type: 'redo' });
        expect(store.getState().build.blocks.size).toBe(1);
    });
});

describe('wheelStep', () => {
    it('scrolling up makes the brush taller, down makes it shorter', () => {
        expect(wheelStep(0, -100)).toBe(1);
        expect(wheelStep(0, 100)).toBe(-1);
    });

    it('reads the sideways delta when Shift turned the wheel sideways', () => {
        expect(wheelStep(-100, 0)).toBe(1);
        expect(wheelStep(100, 0)).toBe(-1);
    });

    it('does nothing without movement', () => {
        expect(wheelStep(0, 0)).toBe(0);
    });
});

describe('isSaveShortcut', () => {
    it('is Ctrl+S or Cmd+S, upper or lower case', () => {
        expect(isSaveShortcut(keyInput('s', { ctrlKey: true }))).toBe(true);
        expect(isSaveShortcut(keyInput('S', { metaKey: true }))).toBe(true);
    });

    it('is not a plain S, nor with Shift or Alt', () => {
        expect(isSaveShortcut(keyInput('s'))).toBe(false);
        expect(
            isSaveShortcut(keyInput('s', { ctrlKey: true, shiftKey: true })),
        ).toBe(false);
        expect(
            isSaveShortcut(keyInput('s', { ctrlKey: true, altKey: true })),
        ).toBe(false);
    });

    it('is not one of the editor shortcuts', () => {
        expect(shortcutFor(keyInput('s', { ctrlKey: true }))).toBeNull();
    });
});
