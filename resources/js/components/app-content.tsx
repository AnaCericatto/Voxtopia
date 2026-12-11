import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

type AppContentProps = ComponentProps<'main'> & {
    /** Use the whole width of the window, not the usual maximum width. */
    wide?: boolean;
};

export function AppContent({
    children,
    wide = false,
    className,
    ...props
}: AppContentProps) {
    return (
        <main
            className={cn(
                'mx-auto flex h-full w-full flex-1 flex-col gap-4 rounded-xl',
                !wide && 'max-w-7xl',
                className,
            )}
            {...props}
        >
            {children}
        </main>
    );
}
