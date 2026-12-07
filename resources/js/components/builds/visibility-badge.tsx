import { visibilityLabel } from '@/lib/build/sharing';
import { cn } from '@/lib/utils';
import type { BuildVisibility } from '@/types';

const colors: Record<BuildVisibility, string> = {
    private: 'bg-card',
    unlisted: 'bg-yellow',
    public: 'bg-accent text-accent-foreground',
};

/** Who can see a build, as a small label. The word is always there: colour is only a hint. */
export function VisibilityBadge({
    visibility,
}: {
    visibility: BuildVisibility;
}) {
    return (
        <span
            className={cn(
                'shrink-0 rounded-md border-2 border-foreground px-1.5 text-xs font-semibold',
                colors[visibility],
            )}
        >
            {visibilityLabel(visibility)}
        </span>
    );
}
