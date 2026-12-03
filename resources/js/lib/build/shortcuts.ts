import type { EditorStore } from './store';

export type ShortcutAction =
    | { type: 'tool'; tool: 'place' | 'remove' | 'replace' | 'assign' | 'pick' }
    | { type: 'layer'; delta: 1 | -1 }
    | { type: 'undo' }
    | { type: 'redo' };

export type KeyInput = {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
};

/**
 * B place, E remove, R replace, A assign step, I pick, [ and ] (or Page Down and
 * Page Up) change the layer, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
 * Rotation has no shortcut yet: cubes look the same turned, so it is hidden.
 */
export function shortcutFor(input: KeyInput): ShortcutAction | null {
    if (input.altKey) {
        return null;
    }

    const key = input.key.toLowerCase();

    if (input.ctrlKey || input.metaKey) {
        if (key === 'z') {
            return input.shiftKey ? { type: 'redo' } : { type: 'undo' };
        }

        if (key === 'y' && !input.shiftKey) {
            return { type: 'redo' };
        }

        return null;
    }

    // Letters with Shift held are left alone, so they stay free for later.
    if (input.shiftKey) {
        return null;
    }

    switch (key) {
        case 'b':
            return { type: 'tool', tool: 'place' };
        case 'e':
            return { type: 'tool', tool: 'remove' };
        case 'r':
            return { type: 'tool', tool: 'replace' };
        case 'i':
            return { type: 'tool', tool: 'pick' };
        case 'a':
            return { type: 'tool', tool: 'assign' };
        case '[':
        case 'pagedown':
            return { type: 'layer', delta: -1 };
        case ']':
        case 'pageup':
            return { type: 'layer', delta: 1 };
        default:
            return null;
    }
}

export function isSaveShortcut(input: KeyInput): boolean {
    return (
        (input.ctrlKey || input.metaKey) &&
        !input.shiftKey &&
        !input.altKey &&
        input.key.toLowerCase() === 's'
    );
}

/** Runs a shortcut on the store. */
export function applyShortcut(
    store: EditorStore,
    action: ShortcutAction,
): void {
    const state = store.getState();

    switch (action.type) {
        case 'tool':
            state.setTool(action.tool);
            break;
        case 'layer':
            state.setLayer(state.layer + action.delta);
            break;
        case 'undo':
            state.undo();
            break;
        case 'redo':
            state.redo();
            break;
    }
}

/**
 * Shift + scroll changes the brush height: scrolling up makes it taller. Some systems
 * turn Shift + wheel into a sideways scroll, so both deltas are checked.
 */
export function wheelStep(deltaX: number, deltaY: number): 1 | -1 | 0 {
    const delta = deltaY !== 0 ? deltaY : deltaX;

    if (delta < 0) {
        return 1;
    }

    return delta > 0 ? -1 : 0;
}
