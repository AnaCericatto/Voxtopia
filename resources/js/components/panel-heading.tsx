import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

type PanelHeadingProps = ComponentProps<'h2'> & {
    /** The heading level. Use h3 under another heading. */
    as?: 'h2' | 'h3';
};

/** The small capitals title of a side panel (Tools, Layer, Steps, Pieces...). */
export function PanelHeading({
    as: Tag = 'h2',
    className,
    ...props
}: PanelHeadingProps) {
    return (
        <Tag
            className={cn(
                'text-xs font-bold tracking-wide uppercase',
                className,
            )}
            {...props}
        />
    );
}
