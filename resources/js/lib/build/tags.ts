import type { BuildTag } from '@/types';

/**
 * The tags to send after adding one: the ones there are, plus what the person typed. What was
 * typed is sent as it is. The server turns it into a slug ("Pixel Art" becomes "pixel-art")
 * and drops repeats, so the browser does not guess how.
 */
export function withTag(tags: BuildTag[], typed: string): string[] {
    return [...tags.map((tag) => tag.slug), typed.trim()];
}

/** The tags to send after removing one. */
export function withoutTag(tags: BuildTag[], slug: string): string[] {
    return tags.filter((tag) => tag.slug !== slug).map((tag) => tag.slug);
}

/** Whether Add can do something: there is text, and the build has room for one more. */
export function canAddTag(
    typed: string,
    count: number,
    limit: number,
): boolean {
    return typed.trim() !== '' && count < limit;
}
