import type { BuildVisibility } from '@/types';

export type VisibilityOption = {
    value: BuildVisibility;
    label: string;
    description: string;
};

/** The choices of the Share dialog, in the order they are shown. */
export const visibilityOptions: VisibilityOption[] = [
    {
        value: 'private',
        label: 'Private',
        description: 'Only you can open this build.',
    },
    {
        value: 'unlisted',
        label: 'Unlisted',
        description:
            'Anyone with the link can view it. It is not listed anywhere.',
    },
    {
        value: 'public',
        label: 'Public',
        description: 'Anyone can find and view it.',
    },
];

/** The short name of a visibility ("Unlisted"). */
export function visibilityLabel(visibility: BuildVisibility): string {
    return (
        visibilityOptions.find((option) => option.value === visibility)
            ?.label ?? visibility
    );
}

/** What to tell the owner after the visibility changed. */
export function sharingMessage(visibility: BuildVisibility): string {
    switch (visibility) {
        case 'private':
            return 'Only you can see this build.';
        case 'unlisted':
            return 'Anyone with the link can view this build.';
        case 'public':
            return 'This build is public.';
    }
}

/** The full address of a page, to give to somebody else. `path` is what the router returns. */
export function buildLink(origin: string, path: string): string {
    return new URL(path, origin).toString();
}
