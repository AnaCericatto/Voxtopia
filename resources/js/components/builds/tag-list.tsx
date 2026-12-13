import { cn } from '@/lib/utils';
import type { BuildTag } from '@/types';

/** The tags of a build, as small labels. Nothing is drawn for a build without tags. */
export function TagList({
    tags,
    className,
}: {
    tags: BuildTag[];
    className?: string;
}) {
    if (tags.length === 0) {
        return null;
    }

    return (
        <ul aria-label="Tags" className={cn('flex flex-wrap gap-1', className)}>
            {tags.map((tag) => (
                <li
                    key={tag.slug}
                    className="rounded-md border-2 border-foreground bg-muted px-1.5 text-xs font-semibold"
                >
                    {tag.name}
                </li>
            ))}
        </ul>
    );
}
