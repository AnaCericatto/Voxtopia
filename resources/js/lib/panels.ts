/** The side panels of the editor that can be opened and closed. */
export type PanelId = 'tools' | 'pieces';

const prefix = 'voxtopia.panel.';

/** The part of `Storage` this file needs, so tests can pass a plain object. */
export type PanelStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * The browser's localStorage, or null when it is missing or blocked (private mode,
 * disabled cookies...). Reading the property itself can throw, hence the try.
 */
export function browserStorage(): PanelStorage | null {
    try {
        return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
        return null;
    }
}

/**
 * What the user chose last time: true (open), false (closed), or null when nothing
 * valid is saved. Anything but the two exact words counts as nothing, because the
 * value lives in the browser and can be edited by hand.
 */
export function readPanelState(
    storage: PanelStorage | null,
    id: PanelId,
): boolean | null {
    try {
        const value = storage?.getItem(prefix + id);

        if (value === 'open') {
            return true;
        }

        return value === 'closed' ? false : null;
    } catch {
        return null;
    }
}

/** Saves the choice. A full or blocked storage is ignored: the panel still works. */
export function writePanelState(
    storage: PanelStorage | null,
    id: PanelId,
    open: boolean,
): void {
    try {
        storage?.setItem(prefix + id, open ? 'open' : 'closed');
    } catch {
        // Nothing to do: the choice only lasts until the page is closed.
    }
}

/** A saved choice wins. Without one, panels start open on large screens only. */
export function initialPanelOpen(
    saved: boolean | null,
    largeScreen: boolean,
): boolean {
    return saved ?? largeScreen;
}
