import { useState } from 'react';
import {
    browserStorage,
    initialPanelOpen,
    readPanelState,
    writePanelState,
} from '@/lib/panels';
import type { PanelId } from '@/lib/panels';

/**
 * Whether a side panel is open. The first time (nothing saved in this browser) it
 * starts open on a large screen and closed on a small one; after that the last
 * choice wins. Every change is saved.
 */
export function usePanelOpen(id: PanelId, largeScreen: boolean) {
    const [open, setOpenState] = useState(() =>
        initialPanelOpen(readPanelState(browserStorage(), id), largeScreen),
    );

    const setOpen = (next: boolean) => {
        setOpenState(next);
        writePanelState(browserStorage(), id, next);
    };

    return [open, setOpen] as const;
}
