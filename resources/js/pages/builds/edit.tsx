import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { BuildOpenError } from '@/components/builds/build-open-error';
import { BuildBar } from '@/components/editor/build-bar';
import { EditorWorkspace } from '@/components/editor/editor-workspace';
import { openBuild } from '@/lib/build/open';
import type {
    Build,
    BuildLimits,
    PieceDescriptor,
    BuildTag,
    Game,
    TagLimits,
} from '@/types';

type EditBuildProps = {
    build: Build;
    /** The pieces in the build's palette, in palette order. */
    palette: PieceDescriptor[];
    /** Every piece the user can build with (the official cubes in M1). */
    officialPieces: PieceDescriptor[];
    limits: BuildLimits;
    version: number;
    games: Game[];
    tags: BuildTag[];
    tagLimits: TagLimits;
};

function EditBuild({
    build,
    palette,
    officialPieces,
    limits,
    version,
    games,
    tags,
    tagLimits,
}: EditBuildProps) {
    // The store is made once, when the page opens. After that the editor owns the build;
    // the `build` prop is only the starting point (saving does not replace it).
    const [opened] = useState(() => {
        try {
            return { store: openBuild(build, palette, limits) };
        } catch (error) {
            return {
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    });

    if (opened.store === undefined) {
        return <BuildOpenError message={opened.error} />;
    }

    return (
        <div className="flex h-full flex-col">
            <Head title={build.title} />

            <BuildBar
                store={opened.store}
                buildId={build.id}
                version={version}
                maxTitle={limits.title}
                visibility={build.visibility}
                allowCopy={build.allow_copy}
                games={games}
                gameId={build.game_id}
                tags={tags}
                tagLimits={tagLimits}
            />

            <div className="relative min-h-0 flex-1">
                <div className="absolute inset-0">
                    <EditorWorkspace
                        store={opened.store}
                        pieces={officialPieces}
                        limits={limits}
                    />
                </div>
            </div>
        </div>
    );
}

// The key makes React start from scratch when you go from one build to another.
export default function EditBuildPage(props: EditBuildProps) {
    return <EditBuild key={props.build.id} {...props} />;
}
