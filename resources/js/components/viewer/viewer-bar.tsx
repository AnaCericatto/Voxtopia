import { Link } from '@inertiajs/react';
import { Pencil } from 'lucide-react';

import { BackToBuilds } from '@/components/builds/back-to-builds';
import { Button } from '@/components/ui/button';
import { edit } from '@/routes/builds';
import type { Build, BuildAbilities, BuildAuthor } from '@/types';

type ViewerBarProps = {
    build: Build;
    author: BuildAuthor;
    can: BuildAbilities;
};

/**
 * The bar above the viewer: the title and the author, and, for the owner only, the way
 * back to "My builds" and the way to edit. Guests and other people only look.
 */
export function ViewerBar({ build, author, can }: ViewerBarProps) {
    return (
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-card px-3 py-2">
            {can.edit && <BackToBuilds />}

            <div className="min-w-0 flex-1">
                <h1 className="truncate font-semibold">{build.title}</h1>
                <p className="truncate text-xs text-muted-foreground">
                    by {author.name} (@{author.username})
                </p>
            </div>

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
