import type { Build, PieceDescriptor } from '@/types';

import { deserialize } from './serialize';
import { createEditorStore } from './store';
import type { EditorLimits, EditorStore } from './store';

/**
 * Turns what the server sends (the build and its palette pieces) into an editor store.
 * This is the one place where saved data becomes an editable build.
 *
 * @param palette the palette pieces in palette order (the `palette` prop of the page)
 * @throws BuildFormatError when the saved data is not valid
 */
export function openBuild(
    build: Pick<Build, 'title' | 'data' | 'steps'>,
    palette: PieceDescriptor[],
    limits: EditorLimits,
): EditorStore {
    const editorBuild = deserialize(build.data, build.steps, palette, limits);

    return createEditorStore({
        title: build.title,
        build: editorBuild,
        limits,
    });
}
