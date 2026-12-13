import { Link } from '@inertiajs/react';
import { Pencil } from 'lucide-react';

import { BackToBuilds } from '@/components/builds/back-to-builds';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/viewer/copy-button';
import { LikeButton } from '@/components/viewer/like-button';
import type { CopyAction } from '@/lib/build/copy';
import type { LikeAction } from '@/lib/build/likes';
import { edit, show } from '@/routes/builds';
import { show as showUser } from '@/routes/users';
import type {
    Build,
    BuildAbilities,
    BuildAuthor,
    BuildOrigin,
    BuildLikes,
} from '@/types';
import { TagList } from '../builds/tag-list';

type ViewerBarProps = {
    build: Build;
    author: BuildAuthor;
    can: BuildAbilities;
    copiedFrom: BuildOrigin | null;
    copy: CopyAction;
    likes: BuildLikes;
    like: LikeAction;
};

/**
 * The bar above the viewer: the title, the author and where a copy came from; a copy
 * button when there is one to offer; and, for the owner only, the way back to "My builds"
 * and the way to edit. Guests and other people only look (or copy).
 */
export function ViewerBar({
    build,
    author,
    can,
    copiedFrom,
    copy,
    likes,
    like,
}: ViewerBarProps) {
    return (
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-card px-3 py-2">
            {can.edit && <BackToBuilds />}

            <div className="min-w-0 flex-1">
                <h1 className="truncate font-semibold">{build.title}</h1>
                <p className="truncate text-xs text-muted-foreground">
                    by {author.name} (
                    <Link
                        href={showUser(author.username)}
                        className="font-semibold underline"
                    >
                        @{author.username}
                    </Link>
                    )
                    {copiedFrom && (
                        <>
                            {' · '}Copied from{' '}
                            <Link
                                href={show(copiedFrom.id)}
                                className="font-semibold underline"
                            >
                                {copiedFrom.title}
                            </Link>{' '}
                            by{' '}
                            <Link
                                href={showUser(copiedFrom.author.username)}
                                className="font-semibold underline"
                            >
                                @{copiedFrom.author.username}
                            </Link>
                        </>
                    )}
                </p>
                {(build.game || (build.tags ?? []).length > 0) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                        {build.game && (
                            <span className="rounded-md border-2 border-foreground bg-yellow px-1.5 text-xs font-semibold">
                                {build.game.name}
                            </span>
                        )}
                        <TagList tags={build.tags ?? []} />
                    </div>
                )}
            </div>

            {like !== null && (
                <LikeButton action={like} buildId={build.id} likes={likes} />
            )}

            {copy !== null && <CopyButton action={copy} buildId={build.id} />}

            {can.edit && (
                <Button asChild variant="outline" size="sm">
                    <Link href={edit(build.id)}>
                        <Pencil />
                        Edit
                    </Link>
                </Button>
            )}
        </div>
    );
}
