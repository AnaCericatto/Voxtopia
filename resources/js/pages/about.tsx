import { Head, Link } from '@inertiajs/react';
import { ExternalLink } from '@/components/external-link';
import { GITHUB_PROFILE_URL, GITHUB_REPO_URL, LINKEDIN_URL } from '@/lib/links';
import { explore, help } from '@/routes';

const link = 'font-semibold underline';

export default function About() {
    return (
        <>
            <Head title="About" />

            <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
                <h1 className="text-2xl font-bold">About Voxtopia</h1>

                <section className="space-y-2">
                    <h2 className="text-lg font-bold">What it is</h2>
                    <p>
                        Voxtopia is a place to plan voxel builds in 3D, split
                        them into steps, and share them so other people can
                        follow along and build the same thing. You can{' '}
                        <Link href={explore()} className={link}>
                            explore
                        </Link>{' '}
                        what others made, like it, and copy a build to make it
                        your own. Questions about how something works are in{' '}
                        <Link href={help()} className={link}>
                            Help
                        </Link>
                        .
                    </p>
                </section>

                <section className="space-y-2">
                    <h2 className="text-lg font-bold">Who made it</h2>
                    <p>
                        I’m Ana Cericatto, a software developer in Waterloo,
                        Ontario! I love Pokopia and other building games, so I
                        decided to create this platform where people can plan
                        and share their builds!
                    </p>
                    <p>
                        <ExternalLink
                            href={GITHUB_PROFILE_URL}
                            className={link}
                        >
                            GitHub
                        </ExternalLink>
                        {' · '}
                        <ExternalLink href={LINKEDIN_URL} className={link}>
                            LinkedIn
                        </ExternalLink>
                    </p>
                </section>

                <section className="space-y-2">
                    <h2 className="text-lg font-bold">How it is built</h2>
                    <p>
                        Laravel and PostgreSQL on the server, React with Inertia
                        in the browser, three.js for the 3D editor, and Tailwind
                        for the styling. The code is public in{' '}
                        <ExternalLink href={GITHUB_REPO_URL} className={link}>
                            the repository
                        </ExternalLink>
                        .
                    </p>
                </section>

                <section className="space-y-2">
                    <h2 className="text-lg font-bold">Good to know</h2>
                    <p>
                        This is a demo, not a company: it can be slow, change,
                        or be turned off. Builds that people make public are not
                        listed by search engines, because nobody reviews them
                        yet.
                    </p>
                </section>

                <section className="space-y-2">
                    <h2 className="text-lg font-bold">
                        Suggestions, questions, want to chat?
                    </h2>
                    <p>
                        <a
                            href="mailto:ana.v.cericatto@gmail.com"
                            className={link}
                        >
                            Send me an email
                        </a>{' '}
                        or a message on LinkedIn!
                    </p>
                </section>
            </div>
        </>
    );
}
