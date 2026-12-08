import { Link, router } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import BuildLikeController from '@/actions/App/Http/Controllers/BuildLikeController';
import { Button } from '@/components/ui/button';
import type { LikeAction } from '@/lib/build/likes';
import { optimisticLike } from '@/lib/build/likes';
import { cn } from '@/lib/utils';
import type { BuildLikes } from '@/types';

type LikeButtonProps = {
    action: Exclude<LikeAction, null>;
    buildId: string;
    likes: BuildLikes;
};

/** The number, with a heart. The word "likes" is for screen readers. */
function Count({ count, filled }: { count: number; filled: boolean }) {
    return (
        <>
            <Heart className={cn(filled && 'fill-current')} aria-hidden />
            <span aria-live="polite">{count.toLocaleString('en-US')}</span>
            <span className="sr-only">{count === 1 ? 'like' : 'likes'}</span>
        </>
    );
}

/**
 * Like (signed in), "Log in to like" (guest) or just the number (the owner). The heart
 * changes at once and goes back if the request fails. The server decides on every request.
 */
export function LikeButton({ action, buildId, likes }: LikeButtonProps) {
    // The state we asked for while the request is on its way; null when nothing is pending.
    const [wanted, setWanted] = useState<boolean | null>(null);
    const shown = optimisticLike(likes, wanted);

    if (action === 'count') {
        return (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold [&_svg]:size-4">
                <Count count={likes.count} filled={false} />
            </span>
        );
    }

    if (action === 'login') {
        return (
            <Button asChild variant="outline" size="sm">
                <Link href={BuildLikeController.start.url(buildId)}>
                    <Heart aria-hidden />
                    Log in to like
                    <span className="text-muted-foreground">
                        {likes.count.toLocaleString('en-US')}
                        <span className="sr-only">
                            {likes.count === 1 ? ' like' : ' likes'}
                        </span>
                    </span>
                </Link>
            </Button>
        );
    }

    const toggle = () => {
        // A second click while the first is on its way would send the opposite request too.
        if (wanted !== null) {
            return;
        }

        const next = !shown.liked;
        setWanted(next);

        // Only `likes` is asked for again, not the whole build. If the request fails the
        // server's numbers stay as they were, so the heart goes back by itself.
        const options = {
            preserveScroll: true,
            only: ['likes'],
            onFinish: () => setWanted(null),
        };

        if (next) {
            router.put(BuildLikeController.update.url(buildId), {}, options);
        } else {
            router.delete(BuildLikeController.destroy.url(buildId), options);
        }
    };

    return (
        <Button
            variant="outline"
            size="sm"
            onClick={toggle}
            aria-pressed={shown.liked}
            aria-disabled={wanted !== null}
        >
            <span className="sr-only">Like</span>
            <Count count={shown.count} filled={shown.liked} />
        </Button>
    );
}
