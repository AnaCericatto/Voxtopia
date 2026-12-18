import { Link } from '@inertiajs/react';
import { ExternalLink } from '@/components/external-link';
import { GITHUB_PROFILE_URL, LINKEDIN_URL } from '@/lib/links';
import { about, help } from '@/routes';
import { FaGithub, FaLinkedin } from 'react-icons/fa6';

const linkClass = 'font-semibold underline-offset-4 hover:underline';
const iconLinkClass =
    'inline-flex rounded-md p-1 hover:bg-yellow focus-visible:outline-2 focus-visible:outline-offset-2';

/** The bottom of every page that has the header. The editor and the sign-in pages have no footer: they need the whole screen. */
export function AppFooter() {
    return (
        <footer className="mt-auto border-t-2 border-foreground bg-card">
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-sm">
                <p className="text-muted-foreground">
                    Voxtopia, a portfolio project by Ana Cericatto
                </p>

                <nav aria-label="Footer">
                    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <li>
                            <Link href={about()} className={linkClass}>
                                About
                            </Link>
                        </li>
                        <li>
                            <Link href={help()} className={linkClass}>
                                Help
                            </Link>
                        </li>
                        <li>
                            <ExternalLink
                                href={GITHUB_PROFILE_URL}
                                className={iconLinkClass}
                                aria-label="Ana Cericatto on GitHub"
                                title="GitHub"
                            >
                                <FaGithub
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </ExternalLink>
                        </li>
                        <li>
                            <ExternalLink
                                href={LINKEDIN_URL}
                                className={iconLinkClass}
                                aria-label="Ana Cericatto on LinkedIn"
                                title="LinkedIn"
                            >
                                <FaLinkedin
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </ExternalLink>
                        </li>
                    </ul>
                </nav>
            </div>
        </footer>
    );
}
