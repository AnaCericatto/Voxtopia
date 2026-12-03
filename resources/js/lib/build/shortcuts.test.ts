import { describe, expect, it } from 'vite-plus/test';

import {
    applyShortcut,
    isSaveShortcut,
    shortcutFor,
    wheelStep,
} from './shortcuts';
import type { KeyInput } from './shortcuts';
import { makeStore } from './store.helpers';

const key = (value: string, modifiers: Partial<KeyInput> = {}): KeyInput => ({
    key: value,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
});

describe('shortcutFor', () => {
    it('chooses the tools with B, E and I (upper or lower case)', () => {
        expect(shortcutFor(key('b'))).toEqual({ type: 'tool', tool: 'place' });
        expect(shortcutFor(key('E'))).toEqual({ type: 'tool', tool: 'remove' });
        expect(shortcutFor(key('i'))).toEqual({ type: 'tool', tool: 'pick' });
        expect(shortcutFor(key('r'))).toEqual({
            type: 'tool',
            tool: 'replace',
        });
        expect(shortcutFor(key('a'))).toEqual({
            type: 'tool',
            tool: 'assign',
        });
    });

    it('moves the layer with [ and ] or Page Down and Page Up', () => {
        expect(shortcutFor(key('['))).toEqual({ type: 'layer', delta: -1 });
        expect(shortcutFor(key(']'))).toEqual({ type: 'layer', delta: 1 });
        expect(shortcutFor(key('PageDown'))).toEqual({
            type: 'layer',
            delta: -1,
        });
        expect(shortcutFor(key('PageUp'))).toEqual({ type: 'layer', delta: 1 });
    });

    it('undoes with Ctrl+Z or Cmd+Z', () => {
        expect(shortcutFor(key('z', { ctrlKey: true }))).toEqual({
            type: 'undo',
        });
        expect(shortcutFor(key('z', { metaKey: true }))).toEqual({
            type: 'undo',
        });
    });

    it('redoes with Ctrl+Shift+Z or Ctrl+Y', () => {
        expect(
            shortcutFor(key('Z', { ctrlKey: true, shiftKey: true })),
        ).toEqual({ type: 'redo' });
        expect(shortcutFor(key('y', { ctrlKey: true }))).toEqual({
            type: 'redo',
        });
    });

    it('ignores other combinations, so browser shortcuts keep working', () => {
        expect(shortcutFor(key('b', { ctrlKey: true }))).toBe(null);
        expect(shortcutFor(key('e', { altKey: true }))).toBe(null);
        expect(shortcutFor(key('B', { shiftKey: true }))).toBe(null);
        expect(shortcutFor(key('t'))).toBe(null);
        expect(shortcutFor(key('Enter'))).toBe(null);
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
        expect(isSaveShortcut(key('s', { ctrlKey: true }))).toBe(true);
        expect(isSaveShortcut(key('S', { metaKey: true }))).toBe(true);
    });

    it('is not a plain S, nor with Shift or Alt', () => {
        expect(isSaveShortcut(key('s'))).toBe(false);
        expect(
            isSaveShortcut(key('s', { ctrlKey: true, shiftKey: true })),
        ).toBe(false);
        expect(isSaveShortcut(key('s', { ctrlKey: true, altKey: true }))).toBe(
            false,
        );
    });

    it('is not one of the editor shortcuts', () => {
        expect(shortcutFor(key('s', { ctrlKey: true }))).toBeNull();
    });
});
