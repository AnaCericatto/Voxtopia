import { Link } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import { TagList } from '@/components/builds/tag-list';
import { countLabel } from '@/lib/profile';
import { show as showBuild } from '@/routes/builds';
import { show as showUser } from '@/routes/users';
import type { BuildCard as BuildCardData } from '@/types';

/**
 * A public build in a list of results. The whole card opens the build: the link on the title is
 * stretched over it, and anything else that is a link on the card (the author) sits above that.
 */
export function BuildCard({ build }: { build: BuildCardData }) {
    return (
        <li className="relative rounded-md border-2 border-foreground bg-card p-4 shadow-hard focus-within:bg-yellow hover:bg-yellow">
            <h3 className="truncate text-lg font-bold">
                <Link
                    href={showBuild(build.id)}
                    className="after:absolute after:inset-0 focus-visible:outline-none"
                >
                    {build.title}
                </Link>
            </h3>

            <p className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
                {build.author && (
                    <>
                        by{' '}
                        <Link
                            href={showUser(build.author.username)}
                            className="relative z-10 font-semibold text-foreground hover:underline"
                        >
                            @{build.author.username}
                        </Link>
                        {' · '}
                    </>
                )}
                {countLabel(build.block_count, 'block')}
                {' · '}
                <Heart className="size-3.5" aria-hidden />
                {countLabel(build.likes_count, 'like')}
            </p>

            {(build.game || build.tags.length > 0) && (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                    {build.game && (
                        <span className="rounded-md border-2 border-foreground bg-yellow px-1.5 text-xs font-semibold">
                            {build.game.name}
                        </span>
                    )}
                    <TagList tags={build.tags} />
                </div>
            )}
        </li>
    );
}
