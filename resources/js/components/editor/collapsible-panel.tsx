import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type CollapsiblePanelProps = {
    /** Used for the element id, so the buttons can point at the panel. */
    id: string;
    /** The panel's name in the tab and in the button labels ("Tools", "Pieces"). */
    label: string;
    side: 'left' | 'right';
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** True on a large screen, where an open panel pushes the canvas aside. */
    largeScreen: boolean;
    /** Classes for the panel itself (gap, scrolling). */
    className?: string;
    children: ReactNode;
};

/**
 * A side panel that closes to a narrow tab on the edge of the editor.
 *
 * - Large screen: open, it takes its own width and the canvas gets narrower.
 * - Small screen: open, it slides over the canvas, which keeps its size, with a dim
 *   backdrop. Tapping the backdrop or pressing Escape closes it.
 *
 * Closed, the panel is hidden (not removed), so its state survives, and it leaves
 * the tab order and the screen reader's view. Focus follows the button the person
 * used: closing moves it to the tab, opening moves it to the close button.
 */
export function CollapsiblePanel({
    id,
    label,
    side,
    open,
    onOpenChange,
    largeScreen,
    className,
    children,
}: CollapsiblePanelProps) {
    const closeButton = useRef<HTMLButtonElement>(null);
    const tab = useRef<HTMLButtonElement>(null);
    // Only move focus after the person pressed a button, not on the first render.
    const moveFocus = useRef(false);

    useEffect(() => {
        if (!moveFocus.current) {
            return;
        }

        moveFocus.current = false;
        (open ? closeButton : tab).current?.focus();
    }, [open]);

    const change = (next: boolean) => {
        moveFocus.current = true;
        onOpenChange(next);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !largeScreen) {
            event.stopPropagation();
            change(false);
        }
    };

    const OpenIcon = side === 'left' ? ChevronRight : ChevronLeft;
    const overlay = open && !largeScreen;

    return (
        <>
            {overlay && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 z-10 bg-foreground/40"
                    onClick={() => change(false)}
                />
            )}

            <div
                className={cn(
                    'shrink-0',
                    // Open on a small screen: the panel floats, so it takes no room here.
                    open ? 'w-64 max-lg:w-0' : 'w-9',
                )}
            >
                <button
                    ref={tab}
                    type="button"
                    aria-expanded={open}
                    aria-controls={id}
                    onClick={() => change(true)}
                    className={cn(
                        'h-full w-full flex-col items-center gap-3 bg-card pt-3 text-xs font-bold tracking-wide uppercase outline-offset-[-3px] hover:bg-muted',
                        open ? 'hidden' : 'flex',
                        side === 'left'
                            ? 'border-r-2 border-foreground'
                            : 'border-l-2 border-foreground',
                    )}
                >
                    <OpenIcon aria-hidden="true" className="size-4" />
                    <span className="[writing-mode:vertical-rl]">
                        <span className="sr-only">Open the </span>
                        {label}
                        <span className="sr-only"> panel</span>
                    </span>
                </button>

                <aside
                    id={id}
                    aria-label={label}
                    onKeyDown={onKeyDown}
                    className={cn(
                        'relative w-64 flex-col bg-card p-3 pt-5',
                        open ? 'flex' : 'hidden',
                        side === 'left'
                            ? 'border-r-2 border-foreground'
                            : 'border-l-2 border-foreground',
                        'h-full',
                        // Small screen: float over the canvas, never wider than the screen.
                        'max-lg:absolute max-lg:inset-y-0 max-lg:z-20 max-lg:max-w-[85vw] max-lg:shadow-hard',
                        side === 'left' ? 'max-lg:left-0' : 'max-lg:right-0',
                        className,
                    )}
                >
                    <button
                        ref={closeButton}
                        type="button"
                        aria-label={`Close the ${label} panel`}
                        onClick={() => change(false)}
                        className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-md border-2 border-foreground hover:bg-muted"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>

                    {children}
                </aside>
            </div>
        </>
    );
}
