import { Link } from '@inertiajs/react';
import { ArrowLeft, Eye, Save } from 'lucide-react';
import { index, show } from '@/routes/builds';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isSaveShortcut } from '@/lib/build/shortcuts';
import type { EditorStore } from '@/lib/build/store';
import { useSaveBuild } from './use-save-build';
import { useUnsavedWarning } from './use-unsaved-warning';

type BuildBarProps = {
    store: EditorStore;
    buildId: string;
    /** The saved version the editor opened with (see use-save-build). */
    version: number;
    /** The longest title the server accepts. */
    maxTitle: number;
};

/** The bar above the editor: back to the list, the title, the unsaved marker and Save. */
export function BuildBar({ store, buildId, version, maxTitle }: BuildBarProps) {
    const title = useStore(store, (state) => state.title);
    const dirty = useStore(store, (state) => state.dirty);
    const { save, saving } = useSaveBuild(store, buildId, version);

    useUnsavedWarning(store);

    // Works everywhere on the page, also while typing in the title.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!isSaveShortcut(event)) {
                return;
            }

            // Stops the browser's own "Save page as".
            event.preventDefault();
            save();
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [save]);

    return (
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-card px-3 py-2">
            <Button asChild variant="ghost" size="sm">
                <Link href={index()}>
                    <ArrowLeft />
                    My builds
                </Link>
            </Button>

            <label htmlFor="build-title" className="sr-only">
                Build title
            </label>
            <Input
                id="build-title"
                value={title}
                maxLength={maxTitle}
                onChange={(event) =>
                    store.getState().setTitle(event.target.value)
                }
                className="max-w-xs font-semibold"
            />

            <span
                role="status"
                className={
                    dirty
                        ? 'text-sm font-semibold'
                        : 'text-sm text-muted-foreground'
                }
            >
                {dirty ? 'Unsaved changes' : 'All changes saved'}
            </span>

            <Button asChild variant="outline" size="sm" className="ml-auto">
                <Link href={show(buildId)}>
                    <Eye />
                    View
                </Link>
            </Button>

            <Button
                size="sm"
                onClick={save}
                disabled={!dirty || saving || title.trim() === ''}
                title="Save (Ctrl+S)"
            >
                <Save />
                {saving ? 'Saving…' : 'Save'}
            </Button>
        </div>
    );
}
