import { Redo2, Undo2 } from 'lucide-react';
import { useStore } from 'zustand';
import { Button } from '@/components/ui/button';
import type { EditorStore } from '@/lib/build/store';
import { ViewSwitch } from './view-switch';
import type { EditorView } from './view-switch';

type HistoryBarProps = {
    store: EditorStore;
    /** The block limit of a build, for the counter. */
    maxBlocks: number;
    /** What the last stroke did, like "Placed 12, skipped 2." */
    status: string;
    view: EditorView;
    onViewChange: (view: EditorView) => void;
};

/** The slim bar above the canvas: undo, redo, the block counter and the last message. */
export function HistoryBar({
    store,
    maxBlocks,
    status,
    view,
    onViewChange,
}: HistoryBarProps) {
    const canUndo = useStore(store, (state) => state.canUndo);
    const canRedo = useStore(store, (state) => state.canRedo);
    const blocks = useStore(store, (state) => state.build.blocks.size);

    return (
        <div className="flex items-center gap-2 border-b-2 border-foreground bg-card px-3 py-2">
            <Button
                variant="outline"
                size="sm"
                disabled={!canUndo}
                onClick={() => store.getState().undo()}
                title="Undo (Ctrl+Z)"
            >
                <Undo2 />
                Undo
            </Button>
            <Button
                variant="outline"
                size="sm"
                disabled={!canRedo}
                onClick={() => store.getState().redo()}
                title="Redo (Ctrl+Shift+Z or Ctrl+Y)"
            >
                <Redo2 />
                Redo
            </Button>

            <span className="ml-3 text-sm font-semibold">
                {blocks.toLocaleString('en-US')} /{' '}
                {maxBlocks.toLocaleString('en-US')} blocks
            </span>

            <span
                role="status"
                className="ml-auto text-sm text-muted-foreground"
            >
                {status}
            </span>

            <ViewSwitch view={view} onChange={onViewChange} />
        </div>
    );
}
