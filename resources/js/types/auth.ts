export type User = {
    name: string;
    username: string;
    bio: string | null;
    avatar_url: string | null;
    email: string;
    email_verified_at: string | null;
};

/** What every page gets as `auth`: the signed-in user, or null for a guest. */
export type Auth = {
    user: User | null;
};
