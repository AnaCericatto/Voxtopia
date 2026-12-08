import { Head, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { BuildOpenError } from '@/components/builds/build-open-error';
import { ClientOnly, SceneFallback } from '@/components/client-only';
import { useViewerPosition } from '@/components/viewer/use-viewer-position';
import { useViewerShortcuts } from '@/components/viewer/use-viewer-shortcuts';
import { ViewerBar } from '@/components/viewer/viewer-bar';
import { ViewerPanel } from '@/components/viewer/viewer-panel';
import { ViewerScene } from '@/components/viewer/viewer-scene';
import { copyAction } from '@/lib/build/copy';
import { likeAction } from '@/lib/build/likes';
import { materialsOf, needsForStep } from '@/lib/build/materials';
import { deserialize } from '@/lib/build/serialize';
import type { EditorBuild } from '@/lib/build/state';
import { countByStep } from '@/lib/build/steps';
import { stepAtPosition } from '@/lib/build/viewer';
import type {
    Build,
    BuildAbilities,
    BuildAuthor,
    BuildLikes,
    BuildLimits,
    BuildOrigin,
    PieceDescriptor,
} from '@/types';
import { ErrorBoundary } from '@/components/error-boundary';

type ShowBuildProps = {
    build: Build;
    /** The pieces in the build's palette, in palette order. */
    palette: PieceDescriptor[];
    /** The pieces the build uses, each with how many blocks (the whole build). */
    materials: PieceDescriptor[];
    limits: BuildLimits;
    author: BuildAuthor;
    can: BuildAbilities;
    copiedFrom: BuildOrigin | null;
    likes: BuildLikes;
};

type ViewerProps = {
    build: Build;
    opened: EditorBuild;
    materials: PieceDescriptor[];
    author: BuildAuthor;
    can: BuildAbilities;
    copiedFrom: BuildOrigin | null;
    likes: BuildLikes;
};

function Viewer({
    build,
    opened,
    materials,
    author,
    can,
    copiedFrom,
    likes,
}: ViewerProps) {
    const { auth } = usePage().props;
    const copy = copyAction({
        isOwner: can.edit,
        canCopy: can.copy,
        signedIn: auth.user !== null,
        allowCopy: build.allow_copy,
    });
    const like = likeAction({
        isPublic: build.visibility === 'public',
        canLike: can.like,
        signedIn: auth.user !== null,
    });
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
    const wholeBuild = useMemo(() => materialsOf(materials), [materials]);

    return (
        <div className="flex h-full flex-col">
            <Head title={build.title}>
                {/* Also sent as a header. No search engine lists a build until there is moderation. */}
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <ViewerBar
                build={build}
                author={author}
                can={can}
                copiedFrom={copiedFrom}
                copy={copy}
                likes={likes}
                like={like}
            />

            {/* Side by side on a wide screen; the panel goes under the 3D view on a phone. */}
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="relative min-h-0 flex-1">
                    <div className="absolute inset-0">
                        <ErrorBoundary name="The 3D view">
                            <ClientOnly fallback={<SceneFallback />}>
                                <ViewerScene
                                    size={size}
                                    palette={palette}
                                    blocks={blocks}
                                    step={stepIndex}
                                />
                            </ClientOnly>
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

function ShowBuild({
    build,
    palette,
    materials,
    limits,
    author,
    can,
    copiedFrom,
    likes,
}: ShowBuildProps) {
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
                <BuildOpenError message={opened.error} />
            </div>
        );
    }

    return (
        <Viewer
            build={build}
            opened={opened.build}
            materials={materials}
            author={author}
            can={can}
            copiedFrom={copiedFrom}
            likes={likes}
        />
    );
}

// The key makes React start from scratch when you go from one build to another.
export default function ShowBuildPage(props: ShowBuildProps) {
    return <ShowBuild key={props.build.id} {...props} />;
}
