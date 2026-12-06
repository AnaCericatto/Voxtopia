import { Head, Link } from '@inertiajs/react';

import { Button } from '@/components/ui/button';
import { index } from '@/routes/builds';

/** Shown instead of the editor or the viewer when the build's data does not pass the checks. */
export function BuildOpenError({ message }: { message: string }) {
    return (
        <div className="mx-auto flex max-w-xl flex-col items-start gap-4 p-8">
            <Head title="Cannot open build" />
            <h1 className="text-2xl font-bold">This build cannot be opened</h1>
            <p className="text-muted-foreground">{message}</p>
            <Button asChild variant="outline">
                <Link href={index()}>Back to My builds</Link>
            </Button>
        </div>
    );
}
