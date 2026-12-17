import { Link } from '@inertiajs/react';
import { tagQuery } from '@/lib/explore';
import { cn } from '@/lib/utils';
import { explore } from '@/routes';
import type { BuildTag } from '@/types';

const label =
    'rounded-md border-2 border-foreground bg-muted px-1.5 text-xs font-semibold';

/**
 * The tags of a build, as small labels. Nothing is drawn for a build without tags.
 *
 * With `linked`, each tag opens the search with that tag on. Leave it off where the whole row is
 * already a link (a link inside a link is not valid HTML). `relative z-10` keeps a tag clickable
 * above a card whose title link is stretched over it (see BuildCard).
 */
export function TagList({
    tags,
    className,
    linked = false,
}: {
    tags: BuildTag[];
    className?: string;
    linked?: boolean;
}) {
    if (tags.length === 0) {
        return null;
    }

    return (
        <ul aria-label="Tags" className={cn('flex flex-wrap gap-1', className)}>
            {tags.map((tag) => (
                <li key={tag.slug} className={linked ? undefined : label}>
                    {linked ? (
                        <Link
                            href={explore({ query: tagQuery(tag.slug) })}
                            aria-label={`Search builds tagged ${tag.name}`}
                            className={cn(
                                label,
                                'relative z-10 inline-block hover:bg-yellow',
                            )}
                        >
                            {tag.name}
                        </Link>
                    ) : (
                        tag.name
                    )}
                </li>
            ))}
        </ul>
    );
}
