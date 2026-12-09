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

/**
 * The version to send with the next save. The page says it in the `version` prop, but a
 * partial reload brings back only the props it asked for, so a missing or old value must not be
 * trusted. Every save the server accepts adds exactly one to the version, so when the value is
 * not newer than the one we sent, the answer is that plus one.
 */
export function versionAfterSave(reported: unknown, previous: number): number {
    return typeof reported === 'number' &&
        Number.isInteger(reported) &&
        reported > previous
        ? reported
        : previous + 1;
}

/**
 * What to tell the person when a save fails: the server's first message, and whether it is a
 * message that says what to do next (it stays on screen longer).
 */
export function saveFailure(errors: Record<string, string | undefined>): {
    message: string;
    long: boolean;
} {
    return {
        message:
            Object.values(errors).find((message) => message !== undefined) ??
            'The build could not be saved.',
        long: Boolean(errors.version || errors.request),
    };
}

/**
 * Whether a page visit takes the person away from the editor, so unsaved work would be lost.
 * Going to another page (GET) does, and so does signing out (a POST that ends the session).
 * Saving and sharing are PUT and PATCH on this same page, and must go through.
 */
export function leavesEditor(
    method: string,
    pathname: string,
    logoutPath: string,
): boolean {
    return method === 'get' || pathname === logoutPath;
}
