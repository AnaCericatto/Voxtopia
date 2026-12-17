import { Head, Link, usePage } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/user-avatar';
import { countLabel, memberSince, profileSorts } from '@/lib/profile';
import { show as showBuild } from '@/routes/builds';
import { edit as editProfile } from '@/routes/profile';
import { show as showUser } from '@/routes/users';
import type { Profile, ProfileBuild, ProfileSort, ProfileStats } from '@/types';
import { explore } from '@/routes';
import { authorQuery } from '@/lib/explore';

type ProfilePageProps = {
    profile: Profile;
    stats: ProfileStats;
    builds: ProfileBuild[];
    sort: ProfileSort;
};

export default function UserProfile({
    profile,
    stats,
    builds,
    sort,
}: ProfilePageProps) {
    const { auth } = usePage().props;
    const isSelf = auth.user?.username === profile.username;

    return (
        <>
            <Head title={`${profile.name} (@${profile.username})`}>
                {/* Also sent as a header. No search engine lists a profile until there is moderation. */}
                <meta name="robots" content="noindex, nofollow" />
            </Head>

            <div className="mx-auto w-full max-w-4xl space-y-6 p-4">
                <header className="flex flex-wrap items-start gap-4 rounded-md border-2 border-foreground bg-card p-4 shadow-hard">
                    <UserAvatar user={profile} className="size-16" />

                    <div className="min-w-0 flex-1 space-y-1">
                        <h1 className="truncate text-2xl font-bold">
                            {profile.name}
                        </h1>
                        <p className="text-muted-foreground">
                            @{profile.username}
                        </p>

                        {profile.bio && (
                            <p className="pt-1 break-words whitespace-pre-line">
                                {profile.bio}
                            </p>
                        )}

                        <p className="pt-1 text-sm text-muted-foreground">
                            Member since {memberSince(profile.member_since)}
                            {' · '}
                            {countLabel(stats.builds, 'build')}
                            {' · '}
                            {countLabel(stats.likes, 'like')}
                        </p>

                        {stats.builds > 0 && (
                            <p className="text-sm">
                                <Link
                                    href={explore({
                                        query: authorQuery(profile.username),
                                    })}
                                    className="font-semibold underline"
                                >
                                    Search their builds
                                </Link>
                            </p>
                        )}
                    </div>

                    {isSelf && (
                        <Button asChild variant="outline" size="sm">
                            <Link href={editProfile()}>Edit profile</Link>
                        </Button>
                    )}
                </header>

                <section aria-labelledby="builds-heading" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 id="builds-heading" className="text-lg font-bold">
                            Public builds
                        </h2>

                        {builds.length > 1 && (
                            <nav
                                aria-label="Order of the builds"
                                className="flex gap-2"
                            >
                                {profileSorts.map(({ value, label }) => (
                                    <Button
                                        key={value}
                                        asChild
                                        size="sm"
                                        variant={
                                            sort === value
                                                ? 'default'
                                                : 'outline'
                                        }
                                    >
                                        <Link
                                            href={showUser(profile.username, {
                                                query: { sort: value },
                                            })}
                                            only={['builds', 'sort']}
                                            preserveScroll
                                            preserveState
                                            aria-current={
                                                sort === value
                                                    ? 'true'
                                                    : undefined
                                            }
                                        >
                                            {label}
                                        </Link>
                                    </Button>
                                ))}
                            </nav>
                        )}
                    </div>

                    {builds.length === 0 ? (
                        <div className="rounded-md border-2 border-foreground bg-card p-8 text-center shadow-hard">
                            <p className="font-semibold">
                                No public builds yet
                            </p>
                            {isSelf && (
                                <p className="text-sm text-muted-foreground">
                                    Only builds you make public appear here. Use
                                    Share in the editor.
                                </p>
                            )}
                        </div>
                    ) : (
                        <ul className="grid gap-3 sm:grid-cols-2">
                            {builds.map((build) => (
                                <li key={build.id}>
                                    <Link
                                        href={showBuild(build.id)}
                                        className="block rounded-md border-2 border-foreground bg-card p-4 shadow-hard hover:bg-yellow focus-visible:bg-yellow"
                                    >
                                        <h3 className="truncate text-lg font-bold">
                                            {build.title}
                                        </h3>
                                        <p className="flex items-center gap-1 text-sm text-muted-foreground">
                                            {countLabel(
                                                build.block_count,
                                                'block',
                                            )}
                                            {' · '}
                                            {new Date(
                                                build.created_at,
                                            ).toLocaleDateString('en-CA')}
                                            {' · '}
                                            <Heart
                                                className="size-3.5"
                                                aria-hidden
                                            />
                                            {countLabel(
                                                build.likes_count,
                                                'like',
                                            )}
                                        </p>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}
