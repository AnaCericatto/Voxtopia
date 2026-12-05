import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';

import { BuildBar } from '@/components/editor/build-bar';
import { EditorWorkspace } from '@/components/editor/editor-workspace';
import { Button } from '@/components/ui/button';
import { openBuild } from '@/lib/build/open';
import { index } from '@/routes/builds';
import type { Build, BuildLimits, PieceDescriptor } from '@/types';

type EditBuildProps = {
    build: Build;
    /** The pieces in the build's palette, in palette order. */
    palette: PieceDescriptor[];
    /** Every piece the user can build with (the official cubes in M1). */
    officialPieces: PieceDescriptor[];
    limits: BuildLimits;
    version: number;
};

function EditBuild({
    build,
    palette,
    officialPieces,
    limits,
    version,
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
        return (
            <div className="mx-auto flex max-w-xl flex-col items-start gap-4 p-8">
                <Head title="Cannot open build" />
                <h1 className="text-2xl font-bold">
                    This build cannot be opened
                </h1>
                <p className="text-muted-foreground">{opened.error}</p>
                <Button asChild variant="outline">
                    <Link href={index()}>Back to My builds</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col">
            <Head title={build.title} />

            <BuildBar
                store={opened.store}
                buildId={build.id}
                version={version}
                maxTitle={limits.title}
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
