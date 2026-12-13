import { Link } from '@inertiajs/react';
import { Eye, Save } from 'lucide-react';
import { show } from '@/routes/builds';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { BackToBuilds } from '@/components/builds/back-to-builds';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isSaveShortcut } from '@/lib/build/shortcuts';
import type { EditorStore } from '@/lib/build/store';
import type { BuildVisibility, BuildTag, Game, TagLimits } from '@/types';
import { ShareDialog } from './share-dialog';
import { useSaveBuild } from './use-save-build';
import { useUnsavedWarning } from './use-unsaved-warning';
import { DetailsDialog } from './details-dialog';

type BuildBarProps = {
    store: EditorStore;
    buildId: string;
    /** The saved version the editor opened with (see use-save-build). */
    version: number;
    /** The longest title the server accepts. */
    maxTitle: number;
    visibility: BuildVisibility;
    allowCopy: boolean;
    games: Game[];
    gameId: string | null;
    tags: BuildTag[];
    tagLimits: TagLimits;
};

/** The bar above the editor: back to the list, the title, the unsaved marker and Save. */
export function BuildBar({
    store,
    buildId,
    version,
    maxTitle,
    visibility,
    allowCopy,
    games,
    gameId,
    tags,
    tagLimits,
}: BuildBarProps) {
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
            <BackToBuilds />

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

            <div className="ml-auto flex items-center gap-3">
                <DetailsDialog
                    buildId={buildId}
                    games={games}
                    gameId={gameId}
                    tags={tags}
                    tagLimits={tagLimits}
                />

                <ShareDialog
                    buildId={buildId}
                    initial={{ visibility, allowCopy }}
                    dirty={dirty}
                />

                <Button asChild variant="outline" size="sm">
                    <Link href={show(buildId)}>
                        <Eye />
                        View
                    </Link>
                </Button>
            </div>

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
