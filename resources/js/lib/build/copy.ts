/** What the viewer offers next to the title, if anything. */
export type CopyAction =
    /** Another signed-in person may copy it. */
    | 'copy'
    /** The owner makes a copy of their own build. */
    | 'duplicate'
    /** A guest: log in first, then come back and copy. */
    | 'login'
    | null;

type CopyInput = {
    /** The person looking is the owner (the server says so with `can.edit`). */
    isOwner: boolean;
    /** The server's answer to "may this person copy it?". */
    canCopy: boolean;
    signedIn: boolean;
    /** The owner allows copies. */
    allowCopy: boolean;
};

/**
 * Which button to show. The server still decides on every copy, so this only chooses what
 * to draw: nobody gets a button that cannot work, except a guest, who is sent to log in.
 */
export function copyAction({
    isOwner,
    canCopy,
    signedIn,
    allowCopy,
}: CopyInput): CopyAction {
    if (isOwner) {
        return 'duplicate';
    }

    if (canCopy) {
        return 'copy';
    }

    return !signedIn && allowCopy ? 'login' : null;
}
