import { Link } from '@inertiajs/react';
import { Pencil } from 'lucide-react';

import { BackToBuilds } from '@/components/builds/back-to-builds';
import { Button } from '@/components/ui/button';
import { edit } from '@/routes/builds';
import type { Build } from '@/types';

/** The bar above the viewer: back to the list, the title and the way to edit. */
export function ViewerBar({ build }: { build: Build }) {
    return (
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-card px-3 py-2">
            <BackToBuilds />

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
