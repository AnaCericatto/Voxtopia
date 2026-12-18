import { Link } from '@inertiajs/react';
import { gameQuery } from '@/lib/explore';
import { cn } from '@/lib/utils';
import { explore } from '@/routes';
import type { Game } from '@/types';

const badge =
    'rounded-md border-2 border-foreground bg-yellow px-1.5 text-xs font-semibold';

/** The game of a build as a small label. With `linked`, it opens the search for that game (see TagList for when to leave it off). */
export function GameBadge({
    game,
    linked = false,
}: {
    game: Pick<Game, 'name' | 'slug'>;
    linked?: boolean;
}) {
    if (!linked) {
        return <span className={badge}>{game.name}</span>;
    }

    return (
        <Link
            href={explore({ query: gameQuery(game.slug) })}
            aria-label={`Search builds of ${game.name}`}
            className={cn(
                badge,
                'relative z-10 hover:bg-foreground hover:text-background',
            )}
        >
            {game.name}
        </Link>
    );
}
