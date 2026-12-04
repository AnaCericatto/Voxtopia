import { useStore } from 'zustand';
import { useMemo } from 'react';
import { usedPieceCount } from '@/lib/build/palette';
import type { EditorStore } from '@/lib/build/store';
import type { PieceDescriptor } from '@/types';

type PiecePanelProps = {
    store: EditorStore;
    /** Every piece the user can build with (the official cubes in M1). */
    pieces: PieceDescriptor[];
    /** The most pieces one build can use. */
    maxPieces: number;
    onMessage: (message: string) => void;
};

/**
 * The panel on the right. Choosing a piece selects it, and the first time it is chosen
 * it also joins the build's palette (the limit is 32 per build). The grid scrolls on
 * its own, so any number of pieces fits without taking space from the canvas.
 */
export function PiecePanel({
    store,
    pieces,
    maxPieces,
    onMessage,
}: PiecePanelProps) {
    const palette = useStore(store, (state) => state.build.palette);
    const blocks = useStore(store, (state) => state.build.blocks);
    const selected = useStore(store, (state) => state.selectedPiece);

    const selectedPiece =
        selected === null ? null : (palette[selected] ?? null);

    const choose = (piece: PieceDescriptor) => {
        if (!store.getState().selectPiece(piece)) {
            onMessage(`This build already uses ${maxPieces} pieces.`);
        }
    };

    const inUse = useMemo(() => usedPieceCount(blocks), [blocks]);

    return (
        <aside className="flex w-64 shrink-0 flex-col gap-3 border-l-2 border-foreground bg-card p-3">
            <section>
                <h2 className="text-xs font-bold tracking-wide uppercase">
                    Pieces
                </h2>
                <p className="text-xs text-muted-foreground">
                    {inUse} / {maxPieces} in this build
                </p>
            </section>

            <div className="flex items-center gap-2 rounded-md border-2 border-foreground p-2">
                <span
                    className="size-6 shrink-0 rounded border-2 border-foreground"
                    style={{
                        backgroundColor:
                            selectedPiece?.base_color ?? 'transparent',
                    }}
                />
                <span className="truncate text-sm font-semibold">
                    {selectedPiece?.name ?? 'No piece selected'}
                </span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="grid grid-cols-5 gap-2 p-1">
                    {pieces.map((piece) => (
                        <button
                            key={piece.id}
                            type="button"
                            title={piece.name}
                            aria-label={piece.name}
                            aria-pressed={piece.id === selectedPiece?.id}
                            onClick={() => choose(piece)}
                            style={{ backgroundColor: piece.base_color }}
                            className="aspect-square w-full rounded-md border-2 border-foreground outline-offset-2 transition-transform hover:-translate-y-0.5 aria-pressed:-translate-y-0.5 aria-pressed:shadow-hard aria-pressed:outline-[3px] aria-pressed:outline-secondary"
                        />
                    ))}
                </div>
            </div>
        </aside>
    );
}
