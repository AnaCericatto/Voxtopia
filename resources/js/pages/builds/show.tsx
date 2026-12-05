import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useViewerPosition } from '@/components/viewer/use-viewer-position';
import { useViewerShortcuts } from '@/components/viewer/use-viewer-shortcuts';
import { ViewerPanel } from '@/components/viewer/viewer-panel';
import { ViewerScene } from '@/components/viewer/viewer-scene';
import { deserialize } from '@/lib/build/serialize';
import type { EditorBuild } from '@/lib/build/state';
import { countByStep } from '@/lib/build/steps';
import { needsForStep, sortByCount, stepAtPosition } from '@/lib/build/viewer';
import { edit, index } from '@/routes/builds';
import type { Build, BuildLimits, PieceDescriptor } from '@/types';
import { ErrorBoundary } from '@/components/error-boundary';

type ShowBuildProps = {
    build: Build;
    /** The pieces in the build's palette, in palette order. */
    palette: PieceDescriptor[];
    /** The pieces the build uses, each with how many blocks (the whole build). */
    materials: PieceDescriptor[];
    limits: BuildLimits;
};

type ViewerProps = {
    build: Build;
    opened: EditorBuild;
    materials: PieceDescriptor[];
};

/** The bar above the viewer: back to the list, the title and the way to edit. */
function ViewerBar({ build }: { build: Build }) {
    return (
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-card px-3 py-2">
            <Button asChild variant="ghost" size="sm">
                <Link href={index()}>
                    <ArrowLeft />
                    My builds
                </Link>
            </Button>

            <h1 className="min-w-0 flex-1 truncate font-semibold">
                {build.title}
            </h1>

            <Button asChild variant="outline" size="sm">
                <Link href={edit(build.id)}>
                    <Pencil />
                    Edit
                </Link>
            </Button>
        </div>
    );
}

function Viewer({ build, opened, materials }: ViewerProps) {
    const { steps, blocks, palette, size } = opened;
    const { position, playing, goTo, next, previous, togglePlay } =
        useViewerPosition(steps.length);

    useViewerShortcuts(previous, next);

    const stepIndex = stepAtPosition(position);

    const stepBlockCounts = useMemo(
        () => countByStep(blocks, steps.length),
        [blocks, steps.length],
    );

    const stepNeeds = useMemo(
        () =>
            stepIndex === null ? [] : needsForStep(blocks, palette, stepIndex),
        [blocks, palette, stepIndex],
    );

    // The server's list is the whole build; the step's list is counted here.
    const wholeBuild = useMemo(
        () =>
            sortByCount(materials).map((piece) => ({
                piece,
                count: piece.count ?? 0,
            })),
        [materials],
    );

    return (
        <div className="flex h-full flex-col">
            <Head title={build.title} />

            <ViewerBar build={build} />

            {/* Side by side on a wide screen; the panel goes under the 3D view on a phone. */}
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="relative min-h-0 flex-1">
                    <div className="absolute inset-0">
                        <ErrorBoundary name="The 3D view">
                            <ViewerScene
                                size={size}
                                palette={palette}
                                blocks={blocks}
                                step={stepIndex}
                            />
                        </ErrorBoundary>
                    </div>
                </div>

                <aside
                    aria-label="Steps and materials"
                    className="h-2/5 overflow-y-auto border-t-2 border-foreground bg-card lg:h-auto lg:w-96 lg:flex-none lg:border-t-0 lg:border-l-2"
                >
                    <ViewerPanel
                        steps={steps}
                        stepBlockCounts={stepBlockCounts}
                        blockCount={build.block_count}
                        position={position}
                        playing={playing}
                        onGoTo={goTo}
                        onPrevious={previous}
                        onNext={next}
                        onTogglePlay={togglePlay}
                        stepNeeds={stepNeeds}
                        materials={wholeBuild}
                    />
                </aside>
            </div>
        </div>
    );
}

function ShowBuild({ build, palette, materials, limits }: ShowBuildProps) {
    // The data is checked with the same rules as the server before anything is drawn.
    const [opened] = useState(() => {
        try {
            return {
                build: deserialize(build.data, build.steps, palette, limits),
            };
        } catch (error) {
            return {
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    });

    if (opened.build === undefined) {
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

    return <Viewer build={build} opened={opened.build} materials={materials} />;
}

// The key makes React start from scratch when you go from one build to another.
export default function ShowBuildPage(props: ShowBuildProps) {
    return <ShowBuild key={props.build.id} {...props} />;
}
