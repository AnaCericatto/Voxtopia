import { Head, Link } from '@inertiajs/react';
import { edit, show } from '@/routes/builds';
import { DeleteBuildDialog } from '@/components/builds/delete-build-dialog';
import { NewBuildDialog } from '@/components/builds/new-build-dialog';
import { Button } from '@/components/ui/button';
import type { BuildLimits, BuildSummary, Game } from '@/types';
import { VisibilityBadge } from '@/components/builds/visibility-badge';
import { TagList } from '@/components/builds/tag-list';

type BuildsIndexProps = {
    builds: BuildSummary[];
    limits: BuildLimits;
    games: Game[];
};

export default function BuildsIndex({
    builds,
    limits,
    games,
}: BuildsIndexProps) {
    const full = builds.length >= limits.builds_per_user;

    return (
        <>
            <Head title="My builds" />

            <div className="w-full space-y-6 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold">My builds</h1>
                        <p className="text-sm text-muted-foreground">
                            {builds.length} / {limits.builds_per_user} builds
                        </p>
                    </div>

                    <NewBuildDialog
                        limits={limits}
                        games={games}
                        disabled={full}
                    />
                </div>

                {builds.length === 0 ? (
                    <div className="rounded-md border-2 border-foreground bg-card p-8 text-center shadow-hard">
                        <h2 className="text-lg font-bold">No builds yet</h2>
                        <p className="text-muted-foreground">
                            Create your first build to open the editor.
                        </p>
                    </div>
                ) : (
                    <ul className="grid gap-3">
                        {builds.map((build) => (
                            <li
                                key={build.id}
                                className="flex flex-wrap items-center gap-3 rounded-md border-2 border-foreground bg-card p-4 shadow-hard"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <h2 className="min-w-0 truncate text-lg font-bold">
                                            {build.title}
                                        </h2>
                                        <VisibilityBadge
                                            visibility={build.visibility}
                                        />
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        {build.block_count.toLocaleString(
                                            'en-US',
                                        )}{' '}
                                        blocks
                                        {build.visibility === 'public' && (
                                            <>
                                                {' · '}
                                                {build.likes_count.toLocaleString(
                                                    'en-US',
                                                )}{' '}
                                                {build.likes_count === 1
                                                    ? 'like'
                                                    : 'likes'}
                                            </>
                                        )}{' '}
                                        {' · '}
                                        edited{' '}
                                        {new Date(
                                            build.updated_at,
                                        ).toLocaleDateString('en-CA')}
                                        {build.game && (
                                            <> · {build.game.name}</>
                                        )}
                                    </p>
                                    <TagList
                                        tags={build.tags ?? []}
                                        className="mt-1"
                                    />
                                </div>

                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="bg-yellow"
                                >
                                    <Link href={show(build.id)}>View</Link>
                                </Button>
                                <Button asChild size="sm">
                                    <Link href={edit(build.id)}>Edit</Link>
                                </Button>
                                <DeleteBuildDialog build={build} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}
