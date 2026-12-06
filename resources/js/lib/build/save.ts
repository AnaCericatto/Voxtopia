import type { EditorBuild } from './state';
import type { EditorStore } from './store';

/** What the build looked like at the moment a save started. */
type SaveSnapshot = { build: EditorBuild; title: string };

/** Remembers the build and title as they are right now, when a save starts. */
export function takeSnapshot(store: EditorStore): SaveSnapshot {
    const { build, title } = store.getState();

    return { build, title };
}

/**
 * Called when the server confirms a save. The server saved the snapshot, not what
 * happened while the request was on its way, so the build only counts as saved if
 * nothing changed in the meantime. Every edit makes a new `build` object, so comparing
 * the objects is enough.
 *
 * @returns whether the build was marked as saved
 */
export function markSavedIfUnchanged(
    store: EditorStore,
    snapshot: SaveSnapshot,
): boolean {
    const { build, title } = store.getState();

    if (build !== snapshot.build || title !== snapshot.title) {
        return false;
    }

    store.getState().markSaved();

    return true;
}
