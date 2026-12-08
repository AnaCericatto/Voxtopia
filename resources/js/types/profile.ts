/** The public part of a person (UserProfileController). Never the email. */
export type Profile = {
    name: string;
    username: string;
    bio: string | null;
    avatar_url: string | null;
    /** When the account was made, as an ISO date. */
    member_since: string;
};

/** Numbers about the public builds of a person. */
export type ProfileStats = {
    builds: number;
    likes: number;
};

/** A public build as a card on a profile (ProfileBuildResource). */
export type ProfileBuild = {
    id: string;
    title: string;
    block_count: number;
    likes_count: number;
    created_at: string;
};

export type ProfileSort = 'newest' | 'liked';
