import { Head } from '@inertiajs/react';
import { useState } from 'react';

import { EditorWorkspace } from '@/components/editor/editor-workspace';
import { demoPalette, makeDemoBuild } from '@/lib/build/demo';
import type { EditorBuild } from '@/lib/build/state';
import { createEditorStore } from '@/lib/build/store';
import type { PieceDescriptor } from '@/types';

const limits = {
    width: 64,
    height: 32,
    depth: 64,
    blocks: 20000,
    palette: 32,
    steps: 100,
};

type SceneDemoProps = {
    /** The official pieces from the database. */
    pieces: PieceDescriptor[];
    /** `?demo=1` starts with the 5,984-block pyramid instead of an empty grid. */
    demo: boolean;
};

function emptyBuild(): EditorBuild {
    return {
        size: { w: 32, h: 16, d: 32 },
        palette: [],
        blocks: new Map(),
        steps: [{ title: 'Step 1', note: null }],
    };
}

/**
 * TEMPORARY page for trying the editor (local environment only) until the real editor
 * page exists. It starts with an empty grid and the official pieces from the
 * database; add `?demo=1` to the address for the big pyramid.
 */
export default function SceneDemo({ pieces, demo }: SceneDemoProps) {
    const [store] = useState(() =>
        createEditorStore({
            title: 'Demo',
            build: demo ? makeDemoBuild() : emptyBuild(),
            limits,
        }),
    );

    return (
        <div className="fixed inset-0">
            <Head title="Editor demo" />

            <EditorWorkspace
                store={store}
                pieces={demo ? demoPalette() : pieces}
                limits={limits}
                stats
            />
        </div>
    );
}
