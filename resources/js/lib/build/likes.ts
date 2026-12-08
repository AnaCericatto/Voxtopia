/** What the viewer shows for likes, if anything. */
export type LikeAction =
    /** A signed-in person who may like (or take the like back). */
    | 'like'
    /** A guest: log in first, then come back and like. */
    | 'login'
    /** Only the number: the owner, who cannot like their own build. */
    | 'count'
    | null;

type LikeInput = {
    isPublic: boolean;
    /** The server's answer to "may this person like it?". */
    canLike: boolean;
    signedIn: boolean;
};

/**
 * Which like control to draw. Only public builds have likes. The server still decides on every
 * request, so this only chooses what to show.
 */
export function likeAction({
    isPublic,
    canLike,
    signedIn,
}: LikeInput): LikeAction {
    if (!isPublic) {
        return null;
    }

    if (canLike) {
        return 'like';
    }

    return signedIn ? 'count' : 'login';
}

type LikeState = { liked: boolean; count: number };

/**
 * What to show while a request is on its way. `wanted` is the state the person asked for, or
 * null when nothing is pending. The count moves by one only when the wanted state differs
 * from what the server last said, so it never moves twice for one click.
 */
export function optimisticLike(
    server: LikeState,
    wanted: boolean | null,
): LikeState {
    if (wanted === null || wanted === server.liked) {
        return server;
    }

    return {
        liked: wanted,
        count: Math.max(0, server.count + (wanted ? 1 : -1)),
    };
}
