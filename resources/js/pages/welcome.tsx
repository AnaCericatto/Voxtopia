import { Head, Link, usePage } from '@inertiajs/react';
import { FallingCubes } from '@/components/falling-cubes';
import { Button } from '@/components/ui/button';
import { register } from '@/routes';
import { index as buildsIndex } from '@/routes/builds';

export default function Welcome() {
    const { auth, name } = usePage().props;

    return (
        <>
            <Head title="Welcome" />
            {/* Fills the space under the header. The cubes land along its bottom edge. */}
            <section className="relative isolate flex min-h-[32rem] flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-16 pb-64 text-center">
                <FallingCubes />

                <div className="relative z-10 flex max-w-3xl flex-col items-center gap-6">
                    <h1 className="text-4xl leading-[1.3] font-semibold tracking-tight sm:text-5xl">
                        Plan your{' '}
                        <mark className="rounded-md border-2 border-foreground bg-yellow box-decoration-clone px-2 text-foreground shadow-hard">
                            voxel builds
                        </mark>
                        , then show others how to build them
                    </h1>

                    <p className="text-lg text-muted-foreground">
                        {name} lets you design in 2D and 3D, share your
                        creation, and walk people through it step by step.
                    </p>

                    <Button asChild size="lg">
                        {auth.user ? (
                            <Link href={buildsIndex()}>Go to your builds</Link>
                        ) : (
                            <Link href={register()}>Create a free account</Link>
                        )}
                    </Button>
                </div>
            </section>
        </>
    );
}

// This page uses the whole width of the window, so the cubes can fall all across it.
Welcome.layout = { wide: true };
