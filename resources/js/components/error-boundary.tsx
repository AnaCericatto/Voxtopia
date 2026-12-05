import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

import { Button } from '@/components/ui/button';

type ErrorBoundaryProps = {
    /** What the part is called in the message, for example "The 3D view". */
    name: string;
    children: ReactNode;
};

type ErrorBoundaryState = {
    failed: boolean;
};

/**
 * Catches a crash in the part of the page it wraps (the 3D view, for example), so the
 * rest of the page stays alive. Without it, one error while drawing blanks the whole app,
 * and an editor with unsaved work would lose it. Error boundaries must be classes.
 */
export class ErrorBoundary extends Component<
    ErrorBoundaryProps,
    ErrorBoundaryState
> {
    state: ErrorBoundaryState = { failed: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        // The only place the cause is written down, for whoever opens the console.
        console.error(`${this.props.name} crashed`, error, info.componentStack);
    }

    render() {
        if (!this.state.failed) {
            return this.props.children;
        }

        return (
            <div
                role="alert"
                className="flex h-full min-h-40 flex-col items-center justify-center gap-3 p-6 text-center"
            >
                <p className="font-semibold">
                    {this.props.name} stopped working.
                </p>
                <p className="max-w-sm text-sm text-muted-foreground">
                    Your build is safe: the rest of the page still works. Try
                    again, and if it keeps failing, reload the page after
                    saving.
                </p>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => this.setState({ failed: false })}
                >
                    Try again
                </Button>
            </div>
        );
    }
}
