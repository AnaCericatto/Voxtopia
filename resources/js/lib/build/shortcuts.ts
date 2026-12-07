import { hasCommandKey } from './keys';
import type { KeyInput } from './keys';
import type { EditorStore } from './store';
import type { Tool } from './tool';

/** The tools that have a key. Rotation has none yet: cubes look the same turned. */
type KeyTool = Exclude<Tool, 'rotate'>;

type ShortcutAction =
    | { type: 'tool'; tool: KeyTool }
    | { type: 'layer'; delta: 1 | -1 }
    | { type: 'undo' }
    | { type: 'redo' };

const TOOL_KEYS = new Map<string, KeyTool>([
    ['b', 'place'],
    ['e', 'remove'],
    ['r', 'replace'],
    ['a', 'assign'],
    ['i', 'pick'],
]);

const LAYER_KEYS = new Map<string, 1 | -1>([
    ['[', -1],
    ['pagedown', -1],
    [']', 1],
    ['pageup', 1],
]);

/**
 * B place, E remove, R replace, A assign step, I pick, [ and ] (or Page Down and
 * Page Up) change the layer, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
 * Rotation has no shortcut yet: cubes look the same turned, so it is hidden.
 */
/**
 * B place, E remove, R replace, A assign step, I pick, [ and ] (or Page Down and
 * Page Up) change the layer, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
 */
export function shortcutFor(input: KeyInput): ShortcutAction | null {
    if (input.altKey) {
        return null;
    }

    const key = input.key.toLowerCase();

    if (hasCommandKey(input)) {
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

    const tool = TOOL_KEYS.get(key);

    if (tool !== undefined) {
        return { type: 'tool', tool };
    }

    const delta = LAYER_KEYS.get(key);

    return delta === undefined ? null : { type: 'layer', delta };
}

export function isSaveShortcut(input: KeyInput): boolean {
    return (
        hasCommandKey(input) &&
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
