import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { index } from '@/routes/builds';

/** The button at the left of the editor bar and the viewer bar. */
export function BackToBuilds() {
    return (
        <Button asChild variant="ghost" size="sm">
            <Link href={index()}>
                <ArrowLeft />
                My builds
            </Link>
        </Button>
    );
}
